import { Module } from '@nestjs/common';
import { BattleController } from './battle.controller';
import { BattleService } from './battle.service';
import { BattleResolverService } from './battle-resolver.service';
import { BattleSessionService } from './battle-session.service';
import { DraftModule } from '../draft/draft.module';
import { MovesModule } from '../moves/moves.module';

@Module({
  imports: [DraftModule, MovesModule],
  controllers: [BattleController],
  providers: [BattleService, BattleResolverService, BattleSessionService],
})
export class BattleModule {}
