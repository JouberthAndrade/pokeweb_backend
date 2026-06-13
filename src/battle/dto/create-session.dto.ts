import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsInt,
  IsString,
  Max,
  Min,
} from 'class-validator';

export class CreateSessionDto {
  @IsString()
  userId!: string;

  @IsInt()
  @Min(1)
  @Max(4)
  leagueId!: number;

  @IsInt()
  @Min(1)
  @Max(3)
  stage!: number;

  @IsArray()
  @ArrayMinSize(5)
  @ArrayMaxSize(5)
  @IsInt({ each: true })
  draftPokemonIds!: number[];
}
