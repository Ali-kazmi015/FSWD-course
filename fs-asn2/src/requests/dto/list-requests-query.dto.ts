import { Transform } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import { Priority } from '../../common/enums/priority.enum';
import { RequestStatus } from '../../common/enums/request-status.enum';
import { parseStrictInt, trimValue } from '../../common/utils/transform.util';

export class ListRequestsQueryDto {
  @IsOptional()
  @Transform(({ value }) => trimValue(value))
  @IsString()
  search?: string;

  @IsOptional()
  @Transform(({ value }) => parseStrictInt(value))
  @IsInt()
  @Min(1)
  categoryId?: number;

  @IsOptional()
  @IsEnum(RequestStatus)
  status?: RequestStatus;

  @IsOptional()
  @IsEnum(Priority)
  priority?: Priority;

  @IsOptional()
  @Transform(({ value }) => parseStrictInt(value))
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @Transform(({ value }) => parseStrictInt(value))
  @IsInt()
  @Min(1)
  @Max(50)
  limit?: number;
}
