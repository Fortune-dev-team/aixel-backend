import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength, MinLength } from 'class-validator';

export class RejectMentorRequestDto {
  @ApiProperty({
    minLength: 1,
    maxLength: 2000,
    example: 'Jadwal tidak tersedia',
  })
  @IsString()
  @MinLength(1)
  @MaxLength(2000)
  reason!: string;
}
