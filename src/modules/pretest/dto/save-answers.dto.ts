import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsInt,
  IsOptional,
  IsUUID,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import {
  LIKERT_MAX,
  LIKERT_MIN,
  MAX_ANSWERS_PER_REQUEST,
} from '../pretest.constants';

export class AnswerItemDto {
  @ApiProperty({ format: 'uuid', description: 'ID soal pretest' })
  @IsUUID()
  question_id!: string;

  // Wajib untuk soal SJT (opsi yang dinilai), dilarang untuk soal self-assessment
  @ApiPropertyOptional({
    format: 'uuid',
    description:
      'Wajib untuk soal SJT dan tidak digunakan untuk penilaian diri',
  })
  @IsOptional()
  @IsUUID()
  option_id?: string;

  @ApiProperty({
    minimum: LIKERT_MIN,
    maximum: LIKERT_MAX,
    description: `Nilai skala Likert (${LIKERT_MIN}–${LIKERT_MAX})`,
  })
  @IsInt()
  @Min(LIKERT_MIN)
  @Max(LIKERT_MAX)
  likert_value!: number;
}

export class SaveAnswersDto {
  @ApiProperty({
    type: [AnswerItemDto],
    minItems: 1,
    maxItems: MAX_ANSWERS_PER_REQUEST,
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(MAX_ANSWERS_PER_REQUEST)
  @ValidateNested({ each: true })
  @Type(() => AnswerItemDto)
  answers!: AnswerItemDto[];
}
