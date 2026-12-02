import { ApiProperty } from '@nestjs/swagger';

export class InterviewScheduleDataResponseDto {
  @ApiProperty({ format: 'uuid' })
  interviewId!: string;

  @ApiProperty({ enum: ['SCHEDULED'] })
  status!: string;

  @ApiProperty({ format: 'date-time' })
  scheduledStart!: Date;

  @ApiProperty({ format: 'date-time' })
  scheduledEnd!: Date;
}

export class InterviewScheduleResponseDto {
  @ApiProperty({ type: InterviewScheduleDataResponseDto })
  data!: InterviewScheduleDataResponseDto;
}

export class InterviewDataResponseDto {
  @ApiProperty({
    oneOf: [
      { type: 'object', additionalProperties: true },
      { type: 'array', items: { type: 'object', additionalProperties: true } },
    ],
    description: 'Data wawancara sesuai endpoint yang diminta',
  })
  data!: Record<string, unknown> | Record<string, unknown>[];
}
