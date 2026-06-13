import { IsString, IsInt, Min } from 'class-validator';

export class RegistrarVitoriaDto {
  @IsString()
  userId!: string;

  @IsInt()
  @Min(0)
  pontuacao!: number;
}
