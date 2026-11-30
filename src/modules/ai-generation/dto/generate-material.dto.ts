import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
export class GenerateMaterialDto {
    @IsString() @MinLength(8) @MaxLength(4000) query!: string;
    @IsOptional() @IsString() @MaxLength(255) title?: string;
}
