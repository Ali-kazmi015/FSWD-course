import { Controller, Get, INestApplication, UseGuards } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import * as bcrypt from 'bcryptjs';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import {
  AuthenticatedUser,
  CurrentUser,
} from '../src/common/decorators/current-user.decorator';
import { Roles } from '../src/common/decorators/roles.decorator';
import { UserRole } from '../src/common/enums';
import { JwtAuthGuard } from '../src/common/guards/jwt-auth.guard';
import { RolesGuard } from '../src/common/guards/roles.guard';
import { resetAndSeedTestDatabase } from '../src/database/seed-database';
import { UserEntity } from '../src/users/entities/user.entity';
import { UsersModule } from '../src/users/users.module';
import { applyTestEnv, restoreTestEnv, SavedTestEnv } from './test-db.helper';

// Test-only controller used to verify JwtAuthGuard, @Roles(), and RolesGuard.
@Controller('auth-test')
@UseGuards(JwtAuthGuard, RolesGuard)
class AuthGuardTestController {
  @Get('any-authenticated')
  getAny(@CurrentUser() user: AuthenticatedUser) {
    return { user };
  }

  @Get('dispatcher-only')
  @Roles(UserRole.DISPATCHER)
  getDispatcherOnly(@CurrentUser() user: AuthenticatedUser) {
    return { allowedRole: user.role };
  }
}

describe('Step 4: UsersModule, AuthModule, JWT, and Guards (PostgreSQL)', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let jwtService: JwtService;
  let savedEnv: SavedTestEnv;

  beforeAll(async () => {
    savedEnv = applyTestEnv();

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule, UsersModule],
      controllers: [AuthGuardTestController],
    }).compile();

    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();

    dataSource = app.get(DataSource);
    jwtService = app.get(JwtService);
  });

  beforeEach(async () => {
    await resetAndSeedTestDatabase(dataSource);
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
    restoreTestEnv(savedEnv);
  });

  function loginAs(email: string, password = 'Campus123') {
    return request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email, password });
  }

  it('1, 2, 4, 6. registers a REQUESTER with normalized email, bcrypt hash, and no password leak', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        fullName: '  Zainab Raza  ',
        email: '  ZAINAB@Campus.Edu  ',
        password: 'Password1',
      })
      .expect(201);

    expect(res.body.success).toBe(true);
    const { user, accessToken } = res.body.data;
    expect(user.fullName).toBe('Zainab Raza');
    expect(user.email).toBe('zainab@campus.edu');
    expect(user.role).toBe(UserRole.REQUESTER);
    expect(user.password).toBeUndefined();
    expect(user.passwordHash).toBeUndefined();
    expect(accessToken).toBeDefined();

    // Verify stored user in PostgreSQL has a real bcrypt hash, not plaintext
    const stored = await dataSource
      .getRepository(UserEntity)
      .findOneBy({ email: 'zainab@campus.edu' });
    expect(stored).toBeDefined();
    expect(stored!.passwordHash).not.toBe('Password1');
    expect(bcrypt.compareSync('Password1', stored!.passwordHash)).toBe(true);

    // Verify JWT payload contains sub (id), email, and role
    const decoded = jwtService.decode(accessToken) as Record<string, any>;
    expect(decoded.sub).toBe(user.id);
    expect(decoded.email).toBe('zainab@campus.edu');
    expect(decoded.role).toBe(UserRole.REQUESTER);
  });

  it('3. rejects duplicate email case-insensitively with 409', async () => {
    await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        fullName: 'Duplicate Alice',
        email: 'ALICE@CAMPUS.EDU',
        password: 'Password1',
      })
      .expect(409);
  });

  it('5. rejects attempts to register as DISPATCHER, TECHNICIAN, or supply supportedCategoryIds', async () => {
    await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        fullName: 'Fake Dispatcher',
        email: 'fakedisp@campus.edu',
        password: 'Password1',
        role: 'DISPATCHER',
      })
      .expect(400);

    await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        fullName: 'Fake Tech',
        email: 'faketech@campus.edu',
        password: 'Password1',
        role: 'TECHNICIAN',
      })
      .expect(400);

    await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        fullName: 'Fake Categories',
        email: 'fakecats@campus.edu',
        password: 'Password1',
        supportedCategoryIds: [1, 2],
      })
      .expect(400);
  });

  it('7, 8, 9. logs in with valid credentials (200), hides hash, and returns generic 401 on wrong credentials', async () => {
    const okRes = await loginAs('  ALICE@campus.edu  ', 'Campus123').expect(200);
    expect(okRes.body.data.accessToken).toBeDefined();
    expect(okRes.body.data.user.email).toBe('alice@campus.edu');
    expect(okRes.body.data.user.password).toBeUndefined();
    expect(okRes.body.data.user.passwordHash).toBeUndefined();

    const wrongEmailRes = await loginAs('nobody@campus.edu', 'Campus123').expect(401);
    const wrongPassRes = await loginAs('alice@campus.edu', 'WrongPass1').expect(401);

    expect(wrongEmailRes.body.message).toBe('Invalid email or password');
    expect(wrongPassRes.body.message).toBe('Invalid email or password');
  });

  it('10, 11. accepts valid JWT and rejects missing, invalid, and expired tokens with 401', async () => {
    const loginRes = await loginAs('alice@campus.edu').expect(200);
    const token = loginRes.body.data.accessToken;

    // Valid token accepted on route without @Roles()
    const okRes = await request(app.getHttpServer())
      .get('/api/auth-test/any-authenticated')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(okRes.body.data.user.email).toBe('alice@campus.edu');

    // Missing token -> 401
    await request(app.getHttpServer())
      .get('/api/auth-test/any-authenticated')
      .expect(401);

    // Invalid token -> 401
    await request(app.getHttpServer())
      .get('/api/auth-test/any-authenticated')
      .set('Authorization', 'Bearer not-a-real-jwt')
      .expect(401);

    // Expired token -> 401
    const expiredToken = jwtService.sign(
      { sub: 1, email: 'alice@campus.edu', role: UserRole.REQUESTER },
      { secret: process.env.JWT_SECRET, expiresIn: '-10s' },
    );
    await request(app.getHttpServer())
      .get('/api/auth-test/any-authenticated')
      .set('Authorization', `Bearer ${expiredToken}`)
      .expect(401);
  });

  it('12, 13. allows matching role in RolesGuard and rejects wrong role with 403', async () => {
    const requesterRes = await loginAs('alice@campus.edu').expect(200);
    const techRes = await loginAs('tech.electric@campus.edu').expect(200);
    const dispatcherRes = await loginAs('dispatcher@campus.edu').expect(200);

    // Allowed role -> 200
    const okRes = await request(app.getHttpServer())
      .get('/api/auth-test/dispatcher-only')
      .set('Authorization', `Bearer ${dispatcherRes.body.data.accessToken}`)
      .expect(200);
    expect(okRes.body.data.allowedRole).toBe(UserRole.DISPATCHER);

    // Wrong roles -> 403
    await request(app.getHttpServer())
      .get('/api/auth-test/dispatcher-only')
      .set('Authorization', `Bearer ${requesterRes.body.data.accessToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .get('/api/auth-test/dispatcher-only')
      .set('Authorization', `Bearer ${techRes.body.data.accessToken}`)
      .expect(403);
  });

  it('14. allows seeded dispatcher and all technician accounts to log in with intact roles and categories', async () => {
    const tech1 = await loginAs('tech.electric@campus.edu').expect(200);
    expect(tech1.body.data.user.role).toBe(UserRole.TECHNICIAN);
    expect([...tech1.body.data.user.supportedCategoryIds].sort((a, b) => a - b)).toEqual([
      1, 4,
    ]);

    const tech2 = await loginAs('tech.plumbing@campus.edu').expect(200);
    expect(tech2.body.data.user.role).toBe(UserRole.TECHNICIAN);
    expect(tech2.body.data.user.supportedCategoryIds).toEqual([2]);

    const tech3 = await loginAs('tech.it@campus.edu').expect(200);
    expect(tech3.body.data.user.role).toBe(UserRole.TECHNICIAN);
    expect([...tech3.body.data.user.supportedCategoryIds].sort((a, b) => a - b)).toEqual([
      1, 3,
    ]);

    const disp = await loginAs('dispatcher@campus.edu').expect(200);
    expect(disp.body.data.user.role).toBe(UserRole.DISPATCHER);
  });
});
