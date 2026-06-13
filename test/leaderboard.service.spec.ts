import { Test } from '@nestjs/testing';
import { ConfigModule } from '@nestjs/config';
import { LeaderboardService } from '../src/leaderboard/leaderboard.service';
import { RedisService } from '../src/redis/redis.service';

describe('LeaderboardService', () => {
  let service: LeaderboardService;
  let redis: RedisService;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [ConfigModule.forRoot()],
      providers: [LeaderboardService, RedisService],
    }).compile();
    service = module.get(LeaderboardService);
    redis = module.get(RedisService);
  });

  afterAll(async () => {
    await redis.onModuleDestroy();
  });

  it('registra pontuação e recupera top 10', async () => {
    await service.registrarVitoria('user-test-001', 10);
    await service.registrarVitoria('user-test-002', 20);
    const top = await service.getTop10Semanal();
    expect(top.length).toBeGreaterThan(0);
    expect(top[0]).toHaveProperty('userId');
    expect(top[0]).toHaveProperty('score');
  });
});
