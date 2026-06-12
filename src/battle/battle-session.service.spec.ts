import { BadRequestException, ConflictException, ForbiddenException, GoneException } from '@nestjs/common'
import { BattleSessionService } from './battle-session.service'
import { BattleResolverService } from './battle-resolver.service'
import { PrismaService } from '../prisma/prisma.service'

const baseSession = {
  id: 's1', userId: 'u1', leagueId: 1, stage: 1, seed: 'aaaa1111-0000-0000-0000-000000000000',
  state: 'AWAITING_POSITION', draftSnapshot: [1, 4, 7, 10, 13],
  trainerSlots: [2, 5, 8, 11, 14], playerSlots: null, result: null, score: null,
  synergyBundle: null, expiresAt: new Date(Date.now() + 600_000),
}

function buildPrisma(session: unknown) {
  return {
    battleSession: {
      create: jest.fn().mockResolvedValue(baseSession),
      findUnique: jest.fn().mockResolvedValue(session),
      update: jest.fn().mockImplementation(({ data }) => Promise.resolve({ ...baseSession, ...data })),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    battleEvent: {
      create: jest.fn().mockResolvedValue(undefined),
      createMany: jest.fn().mockResolvedValue(undefined),
      findMany: jest.fn().mockResolvedValue([]),
    },
    $transaction: jest.fn().mockImplementation((fn: (tx: unknown) => unknown) => fn({
      battleSession: { update: jest.fn() },
      battleEvent: { createMany: jest.fn() },
    })),
  } as unknown as PrismaService
}

const resolverStub = {
  resolveBattle: jest.fn().mockResolvedValue({
    result: 'PLAYER_WIN', score: { player: 3, trainer: 2 }, slots: [],
    synergyBundle: { activeSynergies: [] },
  }),
} as unknown as BattleResolverService

describe('BattleSessionService.position — anticheat', () => {
  const valid = { sessionId: 's1', userId: 'u1', playerSlots: [1, 4, 7, 10, 13] }

  it('403 quando o userId não é o dono', async () => {
    const svc = new BattleSessionService(buildPrisma(baseSession), resolverStub)
    await expect(svc.position({ ...valid, userId: 'intruso' })).rejects.toThrow(ForbiddenException)
  })

  it('409 quando a sessão não está AWAITING_POSITION', async () => {
    const svc = new BattleSessionService(buildPrisma({ ...baseSession, state: 'COMPLETED' }), resolverStub)
    await expect(svc.position(valid)).rejects.toThrow(ConflictException)
  })

  it('400 quando há id fora do draft', async () => {
    const svc = new BattleSessionService(buildPrisma(baseSession), resolverStub)
    await expect(svc.position({ ...valid, playerSlots: [1, 4, 7, 10, 99] })).rejects.toThrow(BadRequestException)
  })

  it('400 quando há ids repetidos', async () => {
    const svc = new BattleSessionService(buildPrisma(baseSession), resolverStub)
    await expect(svc.position({ ...valid, playerSlots: [1, 1, 7, 10, 13] })).rejects.toThrow(BadRequestException)
  })

  it('410 quando a sessão expirou', async () => {
    const expired = { ...baseSession, expiresAt: new Date(Date.now() - 1000) }
    const svc = new BattleSessionService(buildPrisma(expired), resolverStub)
    await expect(svc.position(valid)).rejects.toThrow(GoneException)
  })

  it('happy path: resolve, persiste resultado e devolve outcome', async () => {
    const prisma = buildPrisma(baseSession)
    const svc = new BattleSessionService(prisma, resolverStub)
    const r = await svc.position(valid)
    expect(r.result).toBe('PLAYER_WIN')
    expect(prisma.battleSession.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ id: 's1', state: 'AWAITING_POSITION' }),
      }),
    )
  })

  it('transição atômica falhou (corrida) => 409', async () => {
    const prisma = buildPrisma(baseSession)
    ;(prisma.battleSession.updateMany as jest.Mock).mockResolvedValue({ count: 0 })
    const svc = new BattleSessionService(prisma, resolverStub)
    await expect(svc.position(valid)).rejects.toThrow(ConflictException)
  })
})
