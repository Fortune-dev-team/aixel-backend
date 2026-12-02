import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export class ProposedInterviewSlotDto {
  @ApiProperty({ format: 'date-time', example: '2026-12-10T09:00:00.000Z' })
  @IsDateString()
  startAt!: string;

  @ApiProperty({ format: 'date-time', example: '2026-12-10T10:00:00.000Z' })
  @IsDateString()
  endAt!: string;
}

export class CreateMentorRequestDto {
  @ApiProperty({ format: 'uuid', description: 'ID mentor yang diminta' })
  @IsUUID()
  mentorId!: string;

  @ApiPropertyOptional({ maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  message?: string;

  @ApiProperty({ type: [ProposedInterviewSlotDto], minItems: 1, maxItems: 2 })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(2)
  @ValidateNested({ each: true })
  @Type(() => ProposedInterviewSlotDto)
  slots!: ProposedInterviewSlotDto[];
}
