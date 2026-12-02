import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsInt,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export class InterviewSlotInputDto {
  @ApiProperty({ format: 'date-time', example: '2026-12-10T09:00:00.000Z' })
  @IsDateString()
  startAt!: string;

  @ApiProperty({ format: 'date-time', example: '2026-12-10T10:00:00.000Z' })
  @IsDateString()
  endAt!: string;
}

export class ProposeInterviewSlotsDto {
  @ApiProperty({ type: [InterviewSlotInputDto], minItems: 1, maxItems: 2 })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(2)
  @ValidateNested({ each: true })
  @Type(() => InterviewSlotInputDto)
  slots!: InterviewSlotInputDto[];
}

export class ProposeAlternativeSlotDto {
  @ApiProperty({ type: InterviewSlotInputDto })
  @ValidateNested()
  @Type(() => InterviewSlotInputDto)
  slot!: InterviewSlotInputDto;
}

export class EvaluationCriterionScoreDto {
  @ApiProperty({ format: 'uuid', description: 'ID kriteria rubrik' })
  @IsUUID()
  criterionId!: string;

  @ApiProperty({ minimum: 0, maximum: 100 })
  @IsInt()
  @Min(0)
  @Max(100)
  score!: number;

  @ApiPropertyOptional({ maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  note?: string;
}

export class SubmitInterviewEvaluationDto {
  @ApiProperty({ enum: ['APPROVED', 'NOT_APPROVED'] })
  @IsString()
  @IsIn(['APPROVED', 'NOT_APPROVED'])
  decision!: 'APPROVED' | 'NOT_APPROVED';

  @ApiProperty({ minLength: 1, maxLength: 5000 })
  @IsString()
  @MinLength(1)
  @MaxLength(5000)
  notes!: string;

  @ApiPropertyOptional({
    maxLength: 5000,
    description: 'Wajib diisi jika decision bernilai NOT_APPROVED',
  })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  improvementNotes?: string;

  @ApiProperty({ type: [EvaluationCriterionScoreDto], minItems: 1 })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => EvaluationCriterionScoreDto)
  scores!: EvaluationCriterionScoreDto[];
}
