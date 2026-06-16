/**
 * Integração: LeaderboardService com Redis real.
 *
 * NOTA: O método registrarVitoria() foi refatorado para derivar o score de uma
 * sessão Prisma persistida (anti-manipulação). Ele exige um battleSession
 * COMPLETED/PLAYER_WIN real — impossível neste harness que só conecta o Redis.
 * O teste antigo (`registrarVitoria('user-test-001', 10)`) foi removido porque
 * usava a assinatura antiga (userId, score numérico) e não pode ser adaptado
 * sem um banco Postgres completo.
 *
 * O comportamento de gravação/leitura do ranking é coberto pelos testes
 * unitários em src/leaderboard/leaderboard.service.spec.ts.
 */
import { Test } from '@nestjs/testing';
import { ConfigModule } from '@nestjs/config';
import { LeaderboardService } from '../src/leaderboard/leaderboard.service';
import { RedisService } from '../src/redis/redis.service';
import { PrismaService } from '../src/prisma/prisma.service';

describe('LeaderboardService (integração Redis)', () => {
  let service: LeaderboardService;
  let redis: RedisService;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [ConfigModule.forRoot()],
      providers: [
        LeaderboardService,
        RedisService,
        { provide: PrismaService, useValue: { battleSession: { findUnique: jest.fn() } } },
      ],
    }).compile();
    service = module.get(LeaderboardService);
    redis = module.get(RedisService);
  });

  afterAll(async () => {
    await redis.onModuleDestroy();
  });

  it('getTop10Semanal retorna array (possivelmente vazio) com shape correto', async () => {
    const top = await service.getTop10Semanal();
    expect(Array.isArray(top)).toBe(true);
    for (const entry of top) {
      expect(entry).toHaveProperty('userId');
      expect(entry).toHaveProperty('score');
    }
  });
});
