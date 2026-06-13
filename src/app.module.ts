import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from './prisma/prisma.module';
import { RedisModule } from './redis/redis.module';
import { DraftModule } from './draft/draft.module';
import { BattleModule } from './battle/battle.module';
import { LeaderboardModule } from './leaderboard/leaderboard.module';
import { MovesModule } from './moves/moves.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    RedisModule,
    DraftModule,
    BattleModule,
    LeaderboardModule,
    MovesModule,
  ],
})
export class AppModule {}
