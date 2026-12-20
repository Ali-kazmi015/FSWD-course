import { Transform } from 'class-transformer';
import { IsEmail, IsNotEmpty, IsString } from 'class-validator';
import { trimValue } from '../../common/utils/transform.util';

export class LoginDto {
  @Transform(({ value }) => trimValue(value))
  @IsEmail()
  email: string;

  // Do NOT trim passwords.
  @IsString()
  @IsNotEmpty()
  password: string;
}
