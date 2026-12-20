import { SetMetadata } from '@nestjs/common';
import { UserRole } from '../enums';

export const ROLES_KEY = 'roles';

// Attaches allowed roles metadata to a controller or route handler.
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);
