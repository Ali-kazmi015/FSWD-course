import { Transform } from 'class-transformer';
import { IsEmail, IsString, Length, Matches } from 'class-validator';
import { trimValue } from '../../common/utils/transform.util';

export class RegisterDto {
  @Transform(({ value }) => trimValue(value))
  @IsString()
  @Length(3, 80)
  fullName: string;

  @Transform(({ value }) => trimValue(value))
  @IsEmail()
  email: string;

  // Do NOT trim passwords so whitespace is never silently altered.
  @IsString()
  @Length(8, 72)
  @Matches(/^(?=.*[A-Za-z])(?=.*\d).+$/, {
    message: 'Password must contain at least one letter and one digit',
  })
  password: string;
}
