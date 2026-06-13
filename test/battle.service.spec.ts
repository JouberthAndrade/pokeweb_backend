import { Test } from '@nestjs/testing';
import { ConfigModule } from '@nestjs/config';
import { BattleService } from '../src/battle/battle.service';
import { DraftSeedService } from '../src/draft/draft.seed.service';
import { PrismaService } from '../src/prisma/prisma.service';
import { RedisService } from '../src/redis/redis.service';

describe('BattleService', () => {
  let service: BattleService;
  let seedService: DraftSeedService;
  let redis: RedisService;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [ConfigModule.forRoot()],
      providers: [
        BattleService,
        DraftSeedService,
        { provide: PrismaService, useValue: {} },
        RedisService,
      ],
    }).compile();
    service = module.get(BattleService);
    seedService = module.get(DraftSeedService);
    redis = module.get(RedisService);
  });

  afterAll(async () => {
    await redis.onModuleDestroy();
  });

  it('retorna winner "player" ou "leader"', async () => {
    const { seedId } = await seedService.criarSeed();
    const result = await service.resolve({
      seedId,
      playerPokemonIds: [6, 9, 3, 131, 149, 143],
      jornadaId: 1,
    });
    expect(['player', 'leader']).toContain(result.winner);
  });

  it('resultado é determinístico com a mesma seed', async () => {
    const { seedId } = await seedService.criarSeed();
    const opts = {
      seedId,
      playerPokemonIds: [6, 9, 3, 131, 149, 143],
      jornadaId: 1,
    };
    const r1 = await service.resolve(opts);
    const r2 = await service.resolve(opts);
    expect(r1.winner).toBe(r2.winner);
    expect(r1.score).toBe(r2.score);
  });

  it('seed inválida retorna erro', async () => {
    await expect(
      service.resolve({
        seedId: 'invalido',
        playerPokemonIds: [6],
        jornadaId: 1,
      }),
    ).rejects.toThrow('Seed inválida ou expirada');
  });
});
