import { Controller, Post, Body, HttpCode, HttpStatus } from '@nestjs/common';
import { DraftSeedService } from './draft.seed.service';
import { DraftService, PokemonRecord } from './draft.service';
import { BuildPoolDto } from './dto/build-pool.dto';

@Controller('draft')
export class DraftController {
  constructor(
    private readonly seedService: DraftSeedService,
    private readonly draftService: DraftService,
  ) {}

  @Post('seed')
  @HttpCode(HttpStatus.CREATED)
  async criarSeed(): Promise<{ seedId: string }> {
    return this.seedService.criarSeed();
  }

  @Post('build')
  @HttpCode(HttpStatus.OK)
  async buildPool(
    @Body() dto: BuildPoolDto,
  ): Promise<{ cards: PokemonRecord[] }> {
    return this.draftService.buildPool(dto);
  }
}
