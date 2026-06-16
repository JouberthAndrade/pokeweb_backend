import { ForbiddenException, ConflictException, NotFoundException } from '@nestjs/common';
import { LeaderboardService } from './leaderboard.service';

function makeService(session: unknown) {
  const redis = { zAdd: jest.fn().mockResolvedValue(undefined) };
  const prisma = {
    battleSession: { findUnique: jest.fn().mockResolvedValue(session) },
  };
  const svc = new LeaderboardService(redis as never, prisma as never);
  return { svc, redis, prisma };
}

describe('LeaderboardService.registrarVitoria — por sessionId', () => {
  it('registra pontos derivados da sessão COMPLETED vencedora', async () => {
    const { svc, redis } = makeService({
      userId: 'u1', state: 'COMPLETED', result: 'PLAYER_WIN', score: { player: 4, trainer: 1 },
    });
    await svc.registrarVitoria('u1', 'sess-1');
    expect(redis.zAdd).toHaveBeenCalledWith(expect.any(String), 4, 'u1');
  });

  it('rejeita sessão de outro usuário', async () => {
    const { svc } = makeService({
      userId: 'outro', state: 'COMPLETED', result: 'PLAYER_WIN', score: { player: 4, trainer: 1 },
    });
    await expect(svc.registrarVitoria('u1', 'sess-1')).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('rejeita sessão não vencedora/não concluída', async () => {
    const { svc } = makeService({
      userId: 'u1', state: 'COMPLETED', result: 'TRAINER_WIN', score: { player: 1, trainer: 4 },
    });
    await expect(svc.registrarVitoria('u1', 'sess-1')).rejects.toBeInstanceOf(ConflictException);
  });

  it('rejeita sessão inexistente', async () => {
    const { svc } = makeService(null);
    await expect(svc.registrarVitoria('u1', 'sess-x')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('rejeita sessão vencedora com score malformado', async () => {
    const { svc } = makeService({ userId: 'u1', state: 'COMPLETED', result: 'PLAYER_WIN', score: {} });
    await expect(svc.registrarVitoria('u1', 'sess-1')).rejects.toBeInstanceOf(ConflictException);
  });
});
