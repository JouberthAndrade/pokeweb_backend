import { Test } from '@nestjs/testing';
import { ConfigModule } from '@nestjs/config';
import { RedisService } from '../src/redis/redis.service';

describe('RedisService', () => {
  let service: RedisService;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [ConfigModule.forRoot()],
      providers: [RedisService],
    }).compile();
    service = module.get(RedisService);
  });

  afterAll(async () => {
    await service.onModuleDestroy();
  });

  it('set e get funcionam', async () => {
    await service.set('test:key', 'valor123', 60);
    const val = await service.get('test:key');
    expect(val).toBe('valor123');
  });

  it('TTL expira a chave', async () => {
    await service.set('test:expire', 'temp', 1);
    await new Promise((r) => setTimeout(r, 1100));
    const val = await service.get('test:expire');
    expect(val).toBeNull();
  });
});
