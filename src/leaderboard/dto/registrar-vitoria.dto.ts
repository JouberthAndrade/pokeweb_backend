import { IsString, IsUUID } from 'class-validator';

export class RegistrarVitoriaDto {
  @IsString()
  userId!: string;

  @IsUUID()
  sessionId!: string;
}
