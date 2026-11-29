import { Transform } from 'class-transformer';
import { IsEnum, IsInt, IsString, Length, Min } from 'class-validator';
import { Priority } from '../../common/enums/priority.enum';
import { trimValue } from '../../common/utils/transform.util';

export class CreateRequestDto {
  @Transform(({ value }) => trimValue(value))
  @IsString()
  @Length(5, 100)
  title: string;

  @Transform(({ value }) => trimValue(value))
  @IsString()
  @Length(20, 1000)
  description: string;

  @IsInt()
  @Min(1)
  categoryId: number;

  @Transform(({ value }) => trimValue(value))
  @IsString()
  @Length(2, 80)
  building: string;

  @Transform(({ value }) => trimValue(value))
  @IsString()
  @Length(1, 30)
  room: string;

  @IsEnum(Priority)
  priority: Priority;
}
