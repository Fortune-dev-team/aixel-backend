import { IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export class AssignMemberAttributeDto {
  @IsUUID()
  user_id!: string;

  @IsUUID()
  attribute_id!: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  appointment_reason?: string;
}
