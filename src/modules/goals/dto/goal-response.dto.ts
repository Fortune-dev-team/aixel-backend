import { ApiProperty } from '@nestjs/swagger';

export class GoalAttributeResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  code!: string;

  @ApiProperty()
  name!: string;
}

export class GoalLevelDefinitionResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  level_number!: number;

  @ApiProperty()
  title!: string;
}

export class GoalLevelResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  status!: string;

  @ApiProperty()
  attempts_used!: number;

  @ApiProperty({ type: Number, nullable: true })
  best_score!: number | null;

  @ApiProperty({ type: Date, format: 'date-time' })
  unlocked_at!: Date;

  @ApiProperty({ type: Date, format: 'date-time', nullable: true })
  passed_at!: Date | null;

  @ApiProperty({ type: GoalLevelDefinitionResponseDto })
  level!: GoalLevelDefinitionResponseDto;
}

export class GoalResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  status!: string;

  @ApiProperty({ type: Date, format: 'date-time' })
  started_at!: Date;

  @ApiProperty({ type: Date, format: 'date-time', nullable: true })
  completed_at!: Date | null;

  @ApiProperty({ type: Date, format: 'date-time', nullable: true })
  abandoned_at!: Date | null;

  @ApiProperty({ type: Date, format: 'date-time' })
  created_at!: Date;

  @ApiProperty({ type: GoalAttributeResponseDto })
  attribute!: GoalAttributeResponseDto;

  @ApiProperty({ type: [GoalLevelResponseDto] })
  levels!: GoalLevelResponseDto[];
}
