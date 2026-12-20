import { Transform } from 'class-transformer';
import { IsString, Length } from 'class-validator';
import { trimValue } from '../../common/utils/transform.util';

export class CreateCategoryDto {
  @Transform(({ value }) => trimValue(value))
  @IsString()
  @Length(3, 50)
  name: string;

  @Transform(({ value }) => trimValue(value))
  @IsString()
  @Length(10, 300)
  description: string;
}
