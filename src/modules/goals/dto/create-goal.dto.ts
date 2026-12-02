import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

// userId tidak ada di body: selalu dari token
export class CreateGoalDto {
  @ApiProperty({
    format: 'uuid',
    description: 'ID atribut yang menjadi target goal',
  })
  @IsUUID()
  attribute_id!: string;
}
