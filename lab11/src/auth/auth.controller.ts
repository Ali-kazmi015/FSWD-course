import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { RequiredFieldsPipe } from '../common/pipes/validation.pipe';
import { AuthService } from './auth.service';

@Controller()
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('signup')
  signup(
    @Body(new RequiredFieldsPipe(['name', 'email', 'password']))
    body: { name?: string; email?: string; password?: string },
  ) {
    console.log('[5. Controller] AuthController.signup');
    return this.authService.signup(body);
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  login(
    @Body(new RequiredFieldsPipe(['email', 'password']))
    body: { email?: string; password?: string },
  ) {
    console.log('[5. Controller] AuthController.login');
    return this.authService.login(body);
  }
}
