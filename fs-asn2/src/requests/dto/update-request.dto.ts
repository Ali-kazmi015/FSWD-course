import { Transform } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, IsString, Length, Min } from 'class-validator';
import { Priority } from '../../common/enums/priority.enum';
import { trimValue } from '../../common/utils/transform.util';

export class UpdateRequestDto {
  @IsOptional()
  @Transform(({ value }) => trimValue(value))
  @IsString()
  @Length(5, 100)
  title?: string;

  @IsOptional()
  @Transform(({ value }) => trimValue(value))
  @IsString()
  @Length(20, 1000)
  description?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  categoryId?: number;

  @IsOptional()
  @Transform(({ value }) => trimValue(value))
  @IsString()
  @Length(2, 80)
  building?: string;

  @IsOptional()
  @Transform(({ value }) => trimValue(value))
  @IsString()
  @Length(1, 30)
  room?: string;

  @IsOptional()
  @IsEnum(Priority)
  priority?: Priority;
}
