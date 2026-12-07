import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class InterviewSlotResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  interviewId!: string;

  @ApiProperty({ format: 'uuid' })
  proposedBy!: string;

  @ApiProperty()
  proposerRole!: string;

  @ApiProperty({ format: 'date-time' })
  startAt!: Date;

  @ApiProperty({ format: 'date-time' })
  endAt!: Date;

  @ApiProperty()
  status!: string;
}

export class MentorRequestInterviewResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  mentorRequestId!: string;

  @ApiProperty({ format: 'uuid' })
  goalId!: string;

  @ApiProperty({ format: 'uuid' })
  attributeId!: string;

  @ApiProperty({ format: 'uuid' })
  menteeId!: string;

  @ApiProperty({ format: 'uuid' })
  mentorId!: string;

  @ApiProperty()
  status!: string;

  @ApiProperty()
  roundNumber!: number;

  @ApiProperty({ format: 'date-time', nullable: true })
  scheduledStart!: Date | null;

  @ApiProperty({ format: 'date-time', nullable: true })
  scheduledEnd!: Date | null;

  @ApiProperty({ nullable: true })
  location!: string | null;

  @ApiProperty({ type: [InterviewSlotResponseDto] })
  slots!: InterviewSlotResponseDto[];
}

export class MentorRequestResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  goalId!: string;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  goalLevelProgressId!: string | null;

  @ApiProperty({ format: 'uuid' })
  attributeId!: string;

  @ApiProperty({ format: 'uuid' })
  menteeId!: string;

  @ApiProperty({ format: 'uuid' })
  mentorId!: string;

  @ApiProperty()
  roundNumber!: number;

  @ApiProperty()
  status!: string;

  @ApiProperty({ type: String, nullable: true })
  message!: string | null;

  @ApiProperty({ type: String, nullable: true })
  rejectionReason!: string | null;

  @ApiProperty()
  idempotencyKey!: string;

  @ApiProperty({ type: Date, format: 'date-time', nullable: true })
  expiresAt!: Date | null;

  @ApiProperty({ type: Date, format: 'date-time', nullable: true })
  respondedAt!: Date | null;

  @ApiProperty({ type: Date, format: 'date-time' })
  createdAt!: Date;

  @ApiPropertyOptional({ type: Object, nullable: true })
  mentee?: { id: string; fullName: string | null } | null;

  @ApiPropertyOptional({ type: Object, nullable: true })
  mentor?: { id: string; fullName: string | null } | null;

  @ApiPropertyOptional({ type: Object, nullable: true })
  attribute?: { id: string; name: string | null } | null;

  @ApiProperty({ type: MentorRequestInterviewResponseDto, nullable: true })
  interview?: MentorRequestInterviewResponseDto | null;
}
