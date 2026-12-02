import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class PretestSessionResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: ['IN_PROGRESS', 'SUBMITTED'] })
  status!: string;

  @ApiProperty({ type: Date, format: 'date-time' })
  started_at!: Date;

  @ApiProperty({ type: Date, format: 'date-time', nullable: true })
  submitted_at!: Date | null;
}

export class StartPretestResponseDto extends PretestSessionResponseDto {
  @ApiProperty()
  resumed!: boolean;
}

export class PretestAnswerResponseDto {
  @ApiProperty({ format: 'uuid' })
  question_id!: string;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  option_id!: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  answer_text?: string | null;

  @ApiProperty({ minimum: 1, maximum: 5 })
  likert_value!: number;

  @ApiProperty({ type: Date, format: 'date-time', nullable: true })
  answered_at!: Date | null;
}

export class PretestQuestionOptionResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  label!: string;

  @ApiProperty()
  option_text!: string;

  @ApiProperty()
  sort_order!: number;
}

export class PretestQuestionResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  attribute_id!: string | null;

  @ApiProperty({ enum: ['PRETEST_SELF', 'PRETEST_SJT'] })
  purpose!: string;

  @ApiProperty()
  question_type!: string;

  @ApiProperty()
  stem!: string;

  @ApiProperty({ type: String, nullable: true })
  context_md!: string | null;

  @ApiProperty({ type: [PretestQuestionOptionResponseDto] })
  options!: PretestQuestionOptionResponseDto[];
}

export class PretestSessionDetailResponseDto extends PretestSessionResponseDto {
  @ApiProperty({ type: [PretestQuestionResponseDto] })
  questions!: PretestQuestionResponseDto[];

  @ApiProperty({ type: [PretestAnswerResponseDto] })
  answers!: PretestAnswerResponseDto[];
}

export class SavePretestAnswersResponseDto {
  @ApiProperty()
  saved!: number;

  @ApiProperty({ type: [PretestAnswerResponseDto] })
  answers!: PretestAnswerResponseDto[];
}

export class PretestAttributeResultDto {
  @ApiProperty({ type: 'object', additionalProperties: true, nullable: true })
  attribute!: Record<string, unknown> | null;

  @ApiProperty({ type: Number, nullable: true })
  self_score!: number | null;

  @ApiProperty({ type: Number, nullable: true })
  sjt_score!: number | null;

  @ApiProperty({ type: Number, nullable: true })
  gap_score!: number | null;

  @ApiProperty({ type: String, nullable: true })
  strength_label!: string | null;

  @ApiProperty()
  recommended!: boolean;

  @ApiProperty({ type: Number, nullable: true })
  recommendation_rank!: number | null;
}

export class PretestResultResponseDto {
  @ApiProperty({ format: 'uuid' })
  session_id!: string;

  @ApiProperty({ enum: ['SUBMITTED'] })
  status!: string;

  @ApiProperty({ type: [PretestAttributeResultDto] })
  results!: PretestAttributeResultDto[];
}

export class LatestPretestResultResponseDto {
  @ApiProperty({ format: 'uuid' })
  session_id!: string;

  @ApiProperty({ type: Date, format: 'date-time' })
  submitted_at!: Date;

  @ApiProperty({ type: [PretestAttributeResultDto] })
  results!: PretestAttributeResultDto[];
}
