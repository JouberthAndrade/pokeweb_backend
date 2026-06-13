import { Module } from '@nestjs/common';
import { MovesService } from './moves.service';
import { PokeapiClient } from './pokeapi.client';

// PrismaModule is @Global() — no need to import it here
@Module({
  providers: [MovesService, PokeapiClient],
  exports: [MovesService],
})
export class MovesModule {}
