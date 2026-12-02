import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export class SaveAttemptAnswerDto {
  @ApiPropertyOptional({
    format: 'uuid',
    description:
      'ID opsi jawaban untuk soal pilihan ganda; gunakan salah satu field jawaban.',
  })
  @IsOptional()
  @IsUUID()
  selectedOptionId?: string | null;

  @ApiPropertyOptional({
    maxLength: 20000,
    description:
      'Jawaban teks untuk soal studi kasus; gunakan salah satu field jawaban.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(20000)
  answerText?: string | null;
}
