import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UserRole } from '../common/enums';
import { UserEntity } from './entities/user.entity';

// Safe user shape returned in API responses (never includes passwordHash).
export interface SafeUser {
  id: number;
  fullName: string;
  email: string;
  role: UserRole;
  supportedCategoryIds: number[];
  createdAt: string;
}

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(UserEntity)
    private readonly userRepo: Repository<UserEntity>,
  ) {}

  normalizeEmail(email: string): string {
    return email.trim().toLowerCase();
  }

  async findByEmail(email: string): Promise<UserEntity | null> {
    const normalized = this.normalizeEmail(email);
    return this.userRepo
      .createQueryBuilder('user')
      .leftJoinAndSelect('user.supportedCategories', 'cat')
      .where('LOWER(user.email) = :normalized', { normalized })
      .orderBy('cat.id', 'ASC')
      .getOne();
  }

  async findById(id: number): Promise<UserEntity | null> {
    return this.userRepo.findOne({
      where: { id },
      relations: { supportedCategories: true },
    });
  }

  toSafeUser(user: UserEntity): SafeUser {
    return {
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      role: user.role,
      supportedCategoryIds: (user.supportedCategories ?? []).map((cat) => cat.id),
      createdAt: user.createdAt.toISOString(),
    };
  }

  // Always creates a REQUESTER account; never allows client-supplied roles or categories.
  async createRequester(
    fullName: string,
    email: string,
    passwordHash: string,
  ): Promise<SafeUser> {
    const user = this.userRepo.create({
      fullName,
      email: this.normalizeEmail(email),
      passwordHash,
      role: UserRole.REQUESTER,
      supportedCategories: [],
    });

    const saved = await this.userRepo.save(user);
    return this.toSafeUser(saved);
  }
}
