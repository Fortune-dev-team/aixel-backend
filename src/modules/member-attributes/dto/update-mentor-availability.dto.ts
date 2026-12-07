import { IsBoolean, IsOptional, IsString, MaxLength } from 'class-validator';

export class UpdateMentorAvailabilityDto {
  @IsBoolean()
  is_accepting_mentees!: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  reason?: string;
}
