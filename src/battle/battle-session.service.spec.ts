import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  GoneException,
} from '@nestjs/common';
import { BattleSessionService } from './battle-session.service';
import { BattleResolverService } from './battle-resolver.service';
import { PrismaService } from '../prisma/prisma.service';

const baseSession = {
  id: 's1',
  userId: 'u1',
  leagueId: 1,
  stage: 1,
  seed: 'aaaa1111-0000-0000-0000-000000000000',
  state: 'AWAITING_POSITION',
  draftSnapshot: [1, 4, 7, 10, 13],
  trainerSlots: [2, 5, 8, 11, 14],
  playerSlots: null,
  result: null,
  score: null,
  synergyBundle: null,
  expiresAt: new Date(Date.now() + 600_000),
};

function buildPrisma(session: unknown) {
  const tx = {
    battleSession: {
      create: jest.fn().mockResolvedValue(baseSession),
      update: jest.fn().mockResolvedValue(undefined),
    },
    battleEvent: {
      create: jest.fn().mockResolvedValue(undefined),
      createMany: jest.fn().mockResolvedValue(undefined),
    },
  };
  const prisma = {
    user: {
      upsert: jest.fn().mockResolvedValue(undefined),
    },
    battleSession: {
      findUnique: jest.fn().mockResolvedValue(session),
      update: jest
        .fn()
        .mockImplementation(({ data }) =>
          Promise.resolve({ ...baseSession, ...data }),
        ),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    battleEvent: {
      findMany: jest.fn().mockResolvedValue([]),
    },
    $transaction: jest
      .fn()
      .mockImplementation((fn: (t: unknown) => unknown) => fn(tx)),
  } as unknown as PrismaService;
  return { prisma, tx };
}

const resolverStub = {
  resolveBattle: jest.fn().mockResolvedValue({
    result: 'PLAYER_WIN',
    score: { player: 3, trainer: 2 },
    slots: [],
    synergyBundle: { activeSynergies: [] },
  }),
} as unknown as BattleResolverService;

describe('BattleSessionService.position — anticheat', () => {
  const valid = {
    sessionId: 's1',
    userId: 'u1',
    playerSlots: [1, 4, 7, 10, 13],
  };

  it('403 quando o userId não é o dono', async () => {
    const { prisma } = buildPrisma(baseSession);
    const svc = new BattleSessionService(prisma, resolverStub);
    await expect(svc.position({ ...valid, userId: 'intruso' })).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('409 quando a sessão não está AWAITING_POSITION', async () => {
    const { prisma } = buildPrisma({ ...baseSession, state: 'COMPLETED' });
    const svc = new BattleSessionService(prisma, resolverStub);
    await expect(svc.position(valid)).rejects.toThrow(ConflictException);
  });

  it('400 quando há id fora do draft', async () => {
    const { prisma } = buildPrisma(baseSession);
    const svc = new BattleSessionService(prisma, resolverStub);
    await expect(
      svc.position({ ...valid, playerSlots: [1, 4, 7, 10, 99] }),
    ).rejects.toThrow(BadRequestException);
  });

  it('400 quando há ids repetidos', async () => {
    const { prisma } = buildPrisma(baseSession);
    const svc = new BattleSessionService(prisma, resolverStub);
    await expect(
      svc.position({ ...valid, playerSlots: [1, 1, 7, 10, 13] }),
    ).rejects.toThrow(BadRequestException);
  });

  it('410 quando a sessão expirou', async () => {
    const expired = { ...baseSession, expiresAt: new Date(Date.now() - 1000) };
    const { prisma } = buildPrisma(expired);
    const svc = new BattleSessionService(prisma, resolverStub);
    await expect(svc.position(valid)).rejects.toThrow(GoneException);
  });

  it('happy path: resolve, persiste resultado e devolve outcome', async () => {
    const { prisma, tx } = buildPrisma(baseSession);
    const svc = new BattleSessionService(prisma, resolverStub);
    const r = await svc.position(valid);
    expect(r.result).toBe('PLAYER_WIN');
    // eslint-disable-next-line @typescript-eslint/unbound-method
    const updateMany = prisma.battleSession.updateMany as jest.Mock;

    expect(updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
        where: expect.objectContaining({
          id: 's1',
          state: 'AWAITING_POSITION',
        }),
      }),
    );

    expect(tx.battleEvent.createMany).toHaveBeenCalled();

    const txUpdate = tx.battleSession.update;

    expect(txUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
        data: expect.objectContaining({ state: 'COMPLETED' }),
      }),
    );
  });

  it('transição atômica falhou (corrida) => 409', async () => {
    const { prisma } = buildPrisma(baseSession);
    (prisma.battleSession.updateMany as jest.Mock).mockResolvedValue({
      count: 0,
    });
    const svc = new BattleSessionService(prisma, resolverStub);
    await expect(svc.position(valid)).rejects.toThrow(ConflictException);
  });

  it('falha do resolver devolve sessão para AWAITING_POSITION e propaga erro', async () => {
    const { prisma } = buildPrisma(baseSession);
    const failingResolver = {
      resolveBattle: jest.fn().mockRejectedValue(new Error('boom')),
    } as unknown as BattleResolverService;
    const svc = new BattleSessionService(prisma, failingResolver);
    await expect(svc.position(valid)).rejects.toThrow('boom');
    // eslint-disable-next-line @typescript-eslint/unbound-method
    const update = prisma.battleSession.update as jest.Mock;

    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { state: 'AWAITING_POSITION' } }),
    );
  });
});

describe('BattleSessionService.create', () => {
  it('400 quando o draft não tem 5 ids distintos', async () => {
    const { prisma } = buildPrisma(baseSession);
    const svc = new BattleSessionService(prisma, resolverStub);
    await expect(
      svc.create({
        userId: 'u1',
        leagueId: 1,
        stage: 1,
        draftPokemonIds: [1, 1, 2, 3, 4],
      }),
    ).rejects.toThrow(BadRequestException);
    await expect(
      svc.create({
        userId: 'u1',
        leagueId: 1,
        stage: 1,
        draftPokemonIds: [1, 2, 3],
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('happy path: cria sessão, evento seq 0, e não expõe trainerSlots/seed', async () => {
    const { prisma } = buildPrisma(baseSession);
    const svc = new BattleSessionService(prisma, resolverStub);
    const r = await svc.create({
      userId: 'u1',
      leagueId: 1,
      stage: 1,
      draftPokemonIds: [1, 4, 7, 10, 13],
    });
    expect(r.sessionId).toBe('s1');
    expect(r.trainerThemeTypes.length).toBeGreaterThan(0);
    expect(r).not.toHaveProperty('trainerSlots');
    expect(r).not.toHaveProperty('seed');
  });

  it('ligas 1–2 revelam o time do oponente (trainerTeamIds com 5 ids)', async () => {
    const { prisma } = buildPrisma(baseSession);
    const svc = new BattleSessionService(prisma, resolverStub);
    for (const leagueId of [1, 2]) {
      const r = await svc.create({
        userId: 'u1',
        leagueId,
        stage: 1,
        draftPokemonIds: [1, 4, 7, 10, 13],
      });
      expect(r.trainerTeamIds).toHaveLength(5);
      expect(r.trainerTeamIds!.every((id) => typeof id === 'number')).toBe(true);
    }
  });

  it('ligas 3+ ocultam o time do oponente (trainerTeamIds null)', async () => {
    const { prisma } = buildPrisma(baseSession);
    const svc = new BattleSessionService(prisma, resolverStub);
    for (const leagueId of [3, 4]) {
      const r = await svc.create({
        userId: 'u1',
        leagueId,
        stage: 1,
        draftPokemonIds: [1, 4, 7, 10, 13],
      });
      expect(r.trainerTeamIds).toBeNull();
    }
  });

  it('garante o User antes de criar a sessão (FK do modo convidado)', async () => {
    const { prisma } = buildPrisma(baseSession);
    const svc = new BattleSessionService(prisma, resolverStub);
    await svc.create({
      userId: 'guest-uuid',
      leagueId: 1,
      stage: 1,
      draftPokemonIds: [1, 4, 7, 10, 13],
    });
    // eslint-disable-next-line @typescript-eslint/unbound-method
    const upsert = prisma.user.upsert as jest.Mock;
    expect(upsert).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'guest-uuid' } }),
    );
  });
});
