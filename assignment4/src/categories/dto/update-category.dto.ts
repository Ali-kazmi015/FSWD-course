import { Transform } from 'class-transformer';
import { IsBoolean, IsOptional, IsString, Length } from 'class-validator';
import { trimValue } from '../../common/utils/transform.util';

export class UpdateCategoryDto {
  @IsOptional()
  @Transform(({ value }) => trimValue(value))
  @IsString()
  @Length(3, 50)
  name?: string;

  @IsOptional()
  @Transform(({ value }) => trimValue(value))
  @IsString()
  @Length(10, 300)
  description?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
