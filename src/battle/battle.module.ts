import { Module } from '@nestjs/common'
import { BattleController } from './battle.controller'
import { BattleService } from './battle.service'
import { DraftModule } from '../draft/draft.module'

@Module({
  imports: [DraftModule],
  controllers: [BattleController],
  providers: [BattleService],
})
export class BattleModule {}
