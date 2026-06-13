import { Injectable } from '@nestjs/common';
import { RedisService } from '../redis/redis.service';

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
  constructor(private readonly redis: RedisService) {}

  async registrarVitoria(userId: string, pontuacao: number): Promise<void> {
    await this.redis.zAdd(getChaveSemanal(), pontuacao, userId);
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
