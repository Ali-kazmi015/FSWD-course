import { Transform } from 'class-transformer';
import { IsString, Length } from 'class-validator';
import { trimValue } from '../../common/utils/transform.util';

export class ReopenRequestDto {
  @Transform(({ value }) => trimValue(value))
  @IsString()
  @Length(10, 500)
  reason: string;
}
