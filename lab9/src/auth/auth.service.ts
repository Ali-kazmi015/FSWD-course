import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { StorageService } from '../storage/storage.service';

@Injectable()
export class AuthService {
  constructor(private readonly storage: StorageService) {}

  signup(body: { name?: string; email?: string; password?: string }) {
    const name = String(body?.name || '').trim();
    const email = String(body?.email || '').trim().toLowerCase();
    const password = String(body?.password || '');

    if (!name || !email || !password) {
      throw new BadRequestException('Name, email, and password are required.');
    }

    const data = this.storage.readData();
    if (data.users.some((u) => u.email.toLowerCase() === email)) {
      throw new ConflictException('An account with this email already exists.');
    }

    const newUser = { id: Date.now(), name, email, password };
    data.users.push(newUser);
    this.storage.writeData(data);

    return {
      message: 'Account created successfully',
      user: { id: newUser.id, name: newUser.name, email: newUser.email },
    };
  }

  login(body: { email?: string; password?: string }) {
    const email = String(body?.email || '').trim().toLowerCase();
    const password = String(body?.password || '');

    if (!email || !password) {
      throw new BadRequestException('Email and password are required.');
    }

    const data = this.storage.readData();
    const user = data.users.find(
      (u) => u.email.toLowerCase() === email && u.password === password,
    );

    if (!user) {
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
