import { SetMetadata } from '@nestjs/common';
import { Role } from '../enums/role.enum';

export const ROLES_KEY = 'roles';

// Attaches allowed roles metadata to a controller or route handler.
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);
