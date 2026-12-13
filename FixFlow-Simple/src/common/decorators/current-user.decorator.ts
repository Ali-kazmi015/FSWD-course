import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { UserRole } from '../enums';

export interface AuthenticatedUser {
  id: number;
  fullName: string;
  email: string;
  role: UserRole;
}

// Shortcut parameter decorator to read request.user inside controllers.
export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthenticatedUser => {
    const request = ctx.switchToHttp().getRequest();
    return request.user;
  },
);
