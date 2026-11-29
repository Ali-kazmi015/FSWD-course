import { Inject, Injectable } from '@nestjs/common';
import { Role } from '../common/enums/role.enum';
import { FIXFLOW_STORE } from '../storage/storage.constants';
import { FixFlowStore, UserRecord } from '../storage/storage.interface';

export interface SafeUser {
  id: number;
  fullName: string;
  email: string;
  role: Role;
  supportedCategoryIds: number[];
  createdAt: string;
}

@Injectable()
export class UsersService {
  constructor(@Inject(FIXFLOW_STORE) private readonly store: FixFlowStore) {}

  // Strips passwordHash so sensitive credentials are never returned in API responses.
  toSafeUser(user: UserRecord): SafeUser {
    return {
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      role: user.role,
      supportedCategoryIds: [...user.supportedCategoryIds],
      createdAt: user.createdAt,
    };
  }

  findById(id: number): UserRecord | undefined {
    return this.store.findUserById(id);
  }

  findByEmail(email: string): UserRecord | undefined {
    return this.store.findUserByEmail(email);
  }

  createRequester(fullName: string, email: string, passwordHash: string): SafeUser {
    const created = this.store.createUser({
      fullName,
      email: email.toLowerCase(),
      passwordHash,
      role: Role.REQUESTER,
      supportedCategoryIds: [],
    });
    return this.toSafeUser(created);
  }

  listTechnicians(): UserRecord[] {
    return this.store.getUsers().filter((u) => u.role === Role.TECHNICIAN);
  }
}
