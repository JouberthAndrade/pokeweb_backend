import {
  IsUUID,
  IsArray,
  IsInt,
  Min,
  Max,
  ArrayMinSize,
  ArrayMaxSize,
} from 'class-validator';

export class ResolveBattleDto {
  @IsUUID()
  seedId!: string;

  @IsArray()
  @IsInt({ each: true })
  @ArrayMinSize(1)
  @ArrayMaxSize(6)
  playerPokemonIds!: number[];

  @IsInt()
  @Min(1)
  @Max(10)
  jornadaId!: number;
}
