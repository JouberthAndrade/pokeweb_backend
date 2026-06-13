import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'crypto';
import { RedisService } from '../redis/redis.service';

@Injectable()
export class DraftSeedService {
  private readonly ttl: number;

  constructor(
    private readonly redis: RedisService,
    private readonly config: ConfigService,
  ) {
    this.ttl = this.config.get<number>('SEED_TTL_SECONDS', 300);
  }

  async criarSeed(): Promise<{ seedId: string }> {
    const seedId = randomUUID();
    const seed = randomUUID();
    await this.redis.set(`draft:seed:${seedId}`, seed, this.ttl);
    return { seedId };
  }

  async recuperarSeed(seedId: string): Promise<string | null> {
    return this.redis.get(`draft:seed:${seedId}`);
  }

  async invalidarSeed(seedId: string): Promise<void> {
    await this.redis.del(`draft:seed:${seedId}`);
  }
}
