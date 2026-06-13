import { Test } from '@nestjs/testing';
import { ConfigModule } from '@nestjs/config';
import { DraftSeedService } from '../src/draft/draft.seed.service';
import { RedisService } from '../src/redis/redis.service';
import { PrismaService } from '../src/prisma/prisma.service';

describe('DraftSeedService', () => {
  let service: DraftSeedService;
  let redis: RedisService;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [ConfigModule.forRoot()],
      providers: [
        DraftSeedService,
        RedisService,
        { provide: PrismaService, useValue: {} },
      ],
    }).compile();
    service = module.get(DraftSeedService);
    redis = module.get(RedisService);
  });

  afterAll(async () => {
    await redis.onModuleDestroy();
  });

  it('gera um seedId UUID válido', async () => {
    const { seedId } = await service.criarSeed();
    expect(seedId).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('seed armazenada é recuperável', async () => {
    const { seedId } = await service.criarSeed();
    const seed = await service.recuperarSeed(seedId);
    expect(seed).toBeDefined();
    expect(seed).toHaveLength(36);
  });

  it('seed inválida retorna null', async () => {
    const seed = await service.recuperarSeed('id-invalido');
    expect(seed).toBeNull();
  });
});
