import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { BattleService, BattleResult } from './battle.service';
import { BattleSessionService } from './battle-session.service';
import { CreateSessionDto } from './dto/create-session.dto';
import { PositionDto } from './dto/position.dto';
import { ResolveBattleDto } from './dto/resolve-battle.dto';

@Controller('battle')
export class BattleController {
  constructor(
    private readonly battleService: BattleService,
    private readonly sessions: BattleSessionService,
  ) {}

  // Legado — o front atual usa este endpoint; remover no Plano 3
  @Post('resolve')
  @HttpCode(HttpStatus.OK)
  async resolve(@Body() dto: ResolveBattleDto): Promise<BattleResult> {
    return this.battleService.resolve(dto);
  }

  @Post('session')
  async createSession(@Body() dto: CreateSessionDto) {
    return this.sessions.create(dto);
  }

  @Post('position')
  @HttpCode(HttpStatus.OK)
  async setPosition(@Body() dto: PositionDto) {
    return this.sessions.position(dto);
  }

  @Get('session/:id')
  async getSession(@Param('id', ParseUUIDPipe) id: string) {
    return this.sessions.getSession(id);
  }

  @Get('result/:id')
  async getResult(@Param('id', ParseUUIDPipe) id: string) {
    return this.sessions.getResult(id);
  }

  @Get('replay/:id')
  async replay(@Param('id', ParseUUIDPipe) id: string) {
    return this.sessions.replay(id);
  }
}
