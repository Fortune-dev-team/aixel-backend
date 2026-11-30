import { IsIn, IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';
export class GenerateRubricDto {
    @IsUUID() attributeId!: string;
    @IsUUID() levelId!: string;
    @IsString() @MinLength(8) query!: string;
    @IsString() @MinLength(3) @MaxLength(255) name!: string;
    @IsOptional() @IsIn(['SELF_ASSESSMENT', 'PROJECT', 'GENERAL']) rubricType = 'SELF_ASSESSMENT';
}
