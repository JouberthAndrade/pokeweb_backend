import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { RedisService } from '../redis/redis.service';
import { PrismaService } from '../prisma/prisma.service';

function getChaveSemanal(): string {
  const agora = new Date();
  const ano = agora.getFullYear();
  const inicioAno = new Date(ano, 0, 1);
  const diasPassados = Math.floor(
    (agora.getTime() - inicioAno.getTime()) / 86400000,
  );
  const semana = Math.ceil((diasPassados + 1) / 7);
  return `leaderboard:weekly:${ano}:${semana}`;
}

@Injectable()
export class LeaderboardService {
  constructor(
    private readonly redis: RedisService,
    private readonly prisma: PrismaService,
  ) {}

  async registrarVitoria(userId: string, sessionId: string): Promise<void> {
    const session = await this.prisma.battleSession.findUnique({
      where: { id: sessionId },
    });
    if (!session) throw new NotFoundException('Sessão não encontrada');
    if (session.userId !== userId)
      throw new ForbiddenException('Sessão de outro jogador');
    if (session.state !== 'COMPLETED' || session.result !== 'PLAYER_WIN')
      throw new ConflictException('Sessão não é uma vitória concluída');

    const score = session.score as { player?: number; trainer?: number } | null;
    if (!score || typeof score.player !== 'number') {
      throw new ConflictException('Sessão sem pontuação válida');
    }
    await this.redis.zAdd(getChaveSemanal(), score.player, userId);
  }

  async getTop10Semanal(): Promise<Array<{ userId: string; score: number }>> {
    const raw = await this.redis.zRevRange(getChaveSemanal(), 0, 9);
    const result: Array<{ userId: string; score: number }> = [];
    for (let i = 0; i < raw.length; i += 2) {
      result.push({ userId: raw[i], score: parseFloat(raw[i + 1]) });
    }
    return result;
  }
}
