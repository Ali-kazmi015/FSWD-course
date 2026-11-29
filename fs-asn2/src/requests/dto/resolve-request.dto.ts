import { Transform } from 'class-transformer';
import { IsString, Length } from 'class-validator';
import { trimValue } from '../../common/utils/transform.util';

export class ResolveRequestDto {
  @Transform(({ value }) => trimValue(value))
  @IsString()
  @Length(20, 1000)
  resolutionNote: string;
}
