import {
  IsUUID,
  IsOptional,
  IsString,
  IsArray,
  IsInt,
  Min,
  Max,
} from 'class-validator';

export class BuildPoolDto {
  @IsUUID()
  seedId!: string;

  @IsOptional()
  @IsString()
  tipoBanido?: string;

  @IsOptional()
  @IsArray()
  @IsInt({ each: true })
  indicesTravados?: number[];

  @IsInt()
  @Min(1)
  @Max(10)
  jornadaId!: number;

  @IsInt()
  @Min(1)
  @Max(5)
  rodada!: number;

  @IsOptional()
  @IsArray()
  @IsInt({ each: true })
  playerLockedIds?: number[];

  @IsOptional()
  @IsInt()
  @Min(0)
  reroll?: number;
}
