import {
  Controller,
  Get,
  Post,
  Body,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { LeaderboardService } from './leaderboard.service';
import { RegistrarVitoriaDto } from './dto/registrar-vitoria.dto';

@Controller('leaderboard')
export class LeaderboardController {
  constructor(private readonly service: LeaderboardService) {}

  @Get('weekly')
  async getTop10(): Promise<Array<{ userId: string; score: number }>> {
    return this.service.getTop10Semanal();
  }

  @Post('victory')
  @HttpCode(HttpStatus.OK)
  async registrar(@Body() body: RegistrarVitoriaDto): Promise<void> {
    return this.service.registrarVitoria(body.userId, body.sessionId);
  }
}
