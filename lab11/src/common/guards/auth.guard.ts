import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from '../../auth/user.entity';

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest();
    console.log(`[2. Guard] Checking authorization for ${req.method} ${req.originalUrl}`);

    const authHeader = String(req.headers['authorization'] || '');
    if (!authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedException('Please login first to access this resource.');
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      throw new UnauthorizedException('Please login first to access this resource.');
    }

    let decoded = '';
    try {
      decoded = Buffer.from(token, 'base64').toString('utf8');
    } catch {
      throw new UnauthorizedException('Invalid authentication token.');
    }

    const sepIndex = decoded.indexOf(':');
    if (sepIndex === -1) {
      throw new UnauthorizedException('Invalid authentication token.');
    }

    const id = Number(decoded.slice(0, sepIndex));
    const email = decoded.slice(sepIndex + 1).toLowerCase();

    if (!Number.isInteger(id) || id < 1 || !email) {
      throw new UnauthorizedException('Invalid authentication token.');
    }

    // Query PostgreSQL users table asynchronously to verify the user exists.
    const user = await this.userRepo.findOneBy({ id, email });
    if (!user) {
      throw new UnauthorizedException('Please login first to access this resource.');
    }

    req.user = { id: user.id, name: user.name, email: user.email };
    return true;
  }
}
