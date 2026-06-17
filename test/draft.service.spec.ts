import { Test } from '@nestjs/testing';
import { ConfigModule } from '@nestjs/config';
import { DraftService } from '../src/draft/draft.service';
import { DraftSeedService } from '../src/draft/draft.seed.service';
import { RedisService } from '../src/redis/redis.service';
import { PrismaService } from '../src/prisma/prisma.service';

describe('DraftService', () => {
  let service: DraftService;
  let seedService: DraftSeedService;
  let redis: RedisService;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [ConfigModule.forRoot()],
      providers: [
        DraftService,
        DraftSeedService,
        RedisService,
        { provide: PrismaService, useValue: {} },
      ],
    }).compile();
    service = module.get(DraftService);
    seedService = module.get(DraftSeedService);
    redis = module.get(RedisService);
  });

  afterAll(async () => {
    await redis.onModuleDestroy();
  });

  it('retorna 3 cartas para uma seed válida', async () => {
    const { seedId } = await seedService.criarSeed();
    const pool = await service.buildPool({ seedId, jornadaId: 1, rodada: 1 });
    expect(pool.cards.length).toBe(3);
  });

  it('mesma seed + mesmos parâmetros = mesmo resultado (determinístico)', async () => {
    const { seedId } = await seedService.criarSeed();
    const pool1 = await service.buildPool({ seedId, jornadaId: 1, rodada: 1 });
    const pool2 = await service.buildPool({ seedId, jornadaId: 1, rodada: 1 });
    expect(pool1.cards.map((c) => c.id)).toEqual(pool2.cards.map((c) => c.id));
  });

  it('respeita tipo banido', async () => {
    const { seedId } = await seedService.criarSeed();
    // Types in JSON are in English: 'Fire', 'Water', 'Grass', etc.
    const pool = await service.buildPool({
      seedId,
      jornadaId: 1,
      rodada: 1,
      tipoBanido: 'Fire',
    });
    const temFogo = pool.cards.some((c) => c.types.includes('Fire'));
    expect(temFogo).toBe(false);
  });

  it('seed expirada retorna erro', async () => {
    await expect(
      service.buildPool({ seedId: 'nao-existe', jornadaId: 1, rodada: 1 }),
    ).rejects.toThrow('Seed inválida ou expirada');
  });
});
