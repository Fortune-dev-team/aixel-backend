import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class AssessmentAttemptSummaryResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  attempt_number!: number;

  @ApiProperty()
  status!: string;

  @ApiProperty({ type: Number, nullable: true })
  score_percent!: number | null;

  @ApiProperty({ type: Boolean, nullable: true })
  passed!: boolean | null;

  @ApiProperty({ type: Date, format: 'date-time' })
  started_at!: Date;

  @ApiProperty({ type: Date, format: 'date-time', nullable: true })
  submitted_at!: Date | null;

  @ApiProperty({ type: Date, format: 'date-time', nullable: true })
  graded_at!: Date | null;
}

export class AttemptAnswerSavedResponseDto {
  @ApiProperty({ format: 'uuid' })
  question_id!: string;

  @ApiProperty({ format: 'date-time' })
  answered_at!: Date;
}

export class AssessmentAttemptStatusResponseDto {
  @ApiProperty({ format: 'uuid' })
  attemptId!: string;

  @ApiProperty({ enum: ['GRADED', 'SUBMITTED', 'GRADING'] })
  status!: string;

  @ApiPropertyOptional({ type: Boolean, nullable: true })
  passed!: boolean | null;

  @ApiPropertyOptional({ type: Number, nullable: true })
  scorePercent!: number | null;

  @ApiProperty({ format: 'uuid', required: false })
  jobId?: string;
}
