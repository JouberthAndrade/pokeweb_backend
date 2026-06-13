import { Module } from '@nestjs/common';
import { DraftController } from './draft.controller';
import { DraftService } from './draft.service';
import { DraftSeedService } from './draft.seed.service';

@Module({
  controllers: [DraftController],
  providers: [DraftService, DraftSeedService],
  exports: [DraftSeedService],
})
export class DraftModule {}
