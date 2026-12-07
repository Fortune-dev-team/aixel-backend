import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

export class RubricDescriptorInputDto {
  @IsInt()
  @Min(1)
  @Max(4)
  score!: number;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  label?: string;

  @IsString()
  @MinLength(1)
  @MaxLength(1000)
  descriptor!: string;
}

export class RubricCriterionInputDto {
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;

  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(1)
  weight!: number;

  @IsArray()
  @ArrayMinSize(4)
  @ArrayMaxSize(4)
  @ValidateNested({ each: true })
  @Type(() => RubricDescriptorInputDto)
  descriptors!: RubricDescriptorInputDto[];
}

export class GenerateRubricDto {
  @IsUUID()
  attributeId!: string;

  @IsUUID()
  levelId!: string;

  @IsOptional()
  @IsString()
  @MinLength(8)
  @MaxLength(2000)
  query?: string;

  @IsString()
  @MinLength(3)
  @MaxLength(255)
  name!: string;

  @IsOptional()
  @IsArray()
  @ArrayMinSize(4)
  @ArrayMaxSize(4)
  @ValidateNested({ each: true })
  @Type(() => RubricCriterionInputDto)
  criteria?: RubricCriterionInputDto[];

  @IsOptional()
  @IsIn(['SELF_ASSESSMENT', 'PROJECT', 'GENERAL'])
  rubricType = 'SELF_ASSESSMENT';
}
