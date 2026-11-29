import { IsString, IsUUID, MaxLength, MinLength } from 'class-validator';

export class UploadKnowledgeSourceDto {
    @IsString()
    @MinLength(1)
    @MaxLength(255)
    title!: string;

    @IsUUID()
    attributeId!: string;

    @IsUUID()
    levelId!: string;
}
