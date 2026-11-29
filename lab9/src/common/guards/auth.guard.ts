import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { StorageService } from '../../storage/storage.service';

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly storage: StorageService) {}

  canActivate(context: ExecutionContext): boolean {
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
    const user = this.storage
      .readData()
      .users.find((u) => u.id === id && u.email.toLowerCase() === email);

    if (!user) {
      throw new UnauthorizedException('Please login first to access this resource.');
    }

    req.user = { id: user.id, name: user.name, email: user.email };
    return true;
  }
}
