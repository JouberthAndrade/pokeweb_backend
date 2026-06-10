import { Controller, Post, Body, HttpCode, HttpStatus } from '@nestjs/common'
import { BattleService, BattleResult } from './battle.service'
import { ResolveBattleDto } from './dto/resolve-battle.dto'

@Controller('battle')
export class BattleController {
  constructor(private readonly battleService: BattleService) {}

  @Post('resolve')
  @HttpCode(HttpStatus.OK)
  async resolve(@Body() dto: ResolveBattleDto): Promise<BattleResult> {
    return this.battleService.resolve(dto)
  }
}
