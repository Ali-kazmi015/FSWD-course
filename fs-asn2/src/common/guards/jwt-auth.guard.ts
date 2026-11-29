import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { FIXFLOW_STORE } from '../../storage/storage.constants';
import { FixFlowStore } from '../../storage/storage.interface';

interface JwtPayload {
  sub: number;
  email: string;
  role: string;
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  private readonly logger = new Logger('Lifecycle');

  constructor(
    private readonly jwtService: JwtService,
    @Inject(FIXFLOW_STORE) private readonly store: FixFlowStore,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest();
    const isLifecycleDemo = req.method === 'POST' && req.originalUrl === '/api/requests';

    if (isLifecycleDemo) {
      this.logger.log(`[2. Guard] JwtAuthGuard checking JWT on ${req.method} ${req.originalUrl}`);
    }

    const authHeader = req.headers['authorization'];
    if (!authHeader || typeof authHeader !== 'string' || !authHeader.startsWith('Bearer ')) {
      if (isLifecycleDemo) {
        this.logger.warn('[2. Guard] JwtAuthGuard rejected: missing Bearer token (401)');
      }
      throw new UnauthorizedException('Authentication token is missing');
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      if (isLifecycleDemo) {
        this.logger.warn('[2. Guard] JwtAuthGuard rejected: empty Bearer token (401)');
      }
      throw new UnauthorizedException('Authentication token is missing');
    }

    let payload: JwtPayload;
    try {
      const secret = process.env.JWT_SECRET || 'fixflow-demo-secret';
      payload = this.jwtService.verify<JwtPayload>(token, { secret });
    } catch {
      if (isLifecycleDemo) {
        this.logger.warn('[2. Guard] JwtAuthGuard rejected: invalid or expired token (401)');
      }
      throw new UnauthorizedException('Invalid or expired authentication token');
    }

    const user = this.store.findUserById(payload.sub);
    if (!user) {
      throw new UnauthorizedException('User account no longer exists');
    }

    // Attach safe user info (no password hash) to request for downstream guards and controllers.
    req.user = {
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      role: user.role,
    };

    return true;
  }
}
