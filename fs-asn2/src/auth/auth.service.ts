import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { UsersService } from '../users/users.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
  ) {}

  register(dto: RegisterDto) {
    const normalizedEmail = dto.email.toLowerCase();
    const existing = this.usersService.findByEmail(normalizedEmail);

    if (existing) {
      throw new ConflictException('Email address is already registered');
    }

    const passwordHash = bcrypt.hashSync(dto.password, 8);
    // Public registration always creates a REQUESTER.
    const user = this.usersService.createRequester(dto.fullName, normalizedEmail, passwordHash);

    const accessToken = this.signToken(user.id, user.email, user.role);
    return { user, accessToken };
  }

  login(dto: LoginDto) {
    const normalizedEmail = dto.email.toLowerCase();
    const user = this.usersService.findByEmail(normalizedEmail);

    if (!user || !bcrypt.compareSync(dto.password, user.passwordHash)) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const safeUser = this.usersService.toSafeUser(user);
    const accessToken = this.signToken(safeUser.id, safeUser.email, safeUser.role);
    return { user: safeUser, accessToken };
  }

  private signToken(userId: number, email: string, role: string): string {
    const secret = process.env.JWT_SECRET || 'fixflow-demo-secret';
    const expiresIn = (process.env.JWT_EXPIRES_IN || '1h') as any;
    return this.jwtService.sign({ sub: userId, email, role }, { secret, expiresIn });
  }
}
