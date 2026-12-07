import { IsBoolean, IsOptional, IsString, MaxLength } from 'class-validator';

export class RespondMentorInvitationDto {
  @IsBoolean()
  accept!: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  reason?: string;
}
