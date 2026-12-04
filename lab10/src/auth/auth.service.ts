import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from './user.entity';

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
  ) {}

  async signup(body: { name?: string; email?: string; password?: string }) {
    const name = String(body?.name || '').trim();
    const email = String(body?.email || '').trim().toLowerCase();
    const password = String(body?.password || '');

    if (!name || !email || !password) {
      throw new BadRequestException('Name, email, and password are required.');
    }

    const existing = await this.userRepo.findOneBy({ email });
    if (existing) {
      throw new ConflictException('An account with this email already exists.');
    }

    const user = this.userRepo.create({ name, email, password });
    const savedUser = await this.userRepo.save(user);

    return {
      message: 'Account created successfully',
      user: { id: savedUser.id, name: savedUser.name, email: savedUser.email },
    };
  }

  async login(body: { email?: string; password?: string }) {
    const email = String(body?.email || '').trim().toLowerCase();
    const password = String(body?.password || '');

    if (!email || !password) {
      throw new BadRequestException('Email and password are required.');
    }

    const user = await this.userRepo.findOneBy({ email });
    if (!user || user.password !== password) {
      throw new UnauthorizedException('Invalid email or password.');
    }

    const token = Buffer.from(`${user.id}:${user.email}`).toString('base64');

    return {
      message: 'Login successful',
      user: { id: user.id, name: user.name, email: user.email },
      token,
    };
  }
}
