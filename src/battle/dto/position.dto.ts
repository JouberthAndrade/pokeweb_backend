import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsInt,
  IsString,
  IsUUID,
} from 'class-validator';

export class PositionDto {
  @IsUUID()
  sessionId!: string;

  @IsString()
  userId!: string;

  @IsArray()
  @ArrayMinSize(5)
  @ArrayMaxSize(5)
  @IsInt({ each: true })
  playerSlots!: number[];
}
