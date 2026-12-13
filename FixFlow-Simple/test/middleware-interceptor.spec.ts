import {
  BadRequestException,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  INestApplication,
  Logger,
  Post,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { applyTestEnv, restoreTestEnv, SavedTestEnv } from './test-db.helper';

// Small test-only controller used solely to test middleware + interceptor behavior.
@Controller('test')
class MiddlewareInterceptorTestController {
  @Get('ok')
  getOk() {
    return { message: 'hello' };
  }

  @Post('created')
  @HttpCode(HttpStatus.CREATED)
  postCreated() {
    return { id: 10 };
  }

  @Get('already-wrapped')
  getAlreadyWrapped() {
    return {
      success: true,
      data: { already: true },
      requestId: 'preset-id',
    };
  }

  @Get('fail')
  getFail() {
    throw new BadRequestException('Sample validation error');
  }
}

describe('Step 3: RequestIdMiddleware and ResponseInterceptor', () => {
  let app: INestApplication;
  let savedEnv: SavedTestEnv;

  beforeAll(async () => {
    savedEnv = applyTestEnv();

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
      controllers: [MiddlewareInterceptorTestController],
    }).compile();

    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
    restoreTestEnv(savedEnv);
  });

  it('1, 3, 4, 5. generates UUID X-Request-Id when missing and wraps successful response', async () => {
    const res = await request(app.getHttpServer()).get('/api/test/ok').expect(200);

    const headerId = res.headers['x-request-id'];
    expect(headerId).toBeDefined();
    expect(headerId).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
    );
    expect(res.body).toEqual({
      success: true,
      data: { message: 'hello' },
      requestId: headerId,
    });
  });

  it('2, 3, 5. reuses a supplied X-Request-Id header in response header and body', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/test/ok')
      .set('X-Request-Id', 'custom-trace-123')
      .expect(200);

    expect(res.headers['x-request-id']).toBe('custom-trace-123');
    expect(res.body).toEqual({
      success: true,
      data: { message: 'hello' },
      requestId: 'custom-trace-123',
    });
  });

  it('6. preserves original HTTP status codes (e.g., 201 Created)', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/test/created')
      .set('X-Request-Id', 'create-req-1')
      .expect(201);

    expect(res.body).toEqual({
      success: true,
      data: { id: 10 },
      requestId: 'create-req-1',
    });
  });

  it('7. does not wrap error responses in { success: true, ... } and still sets X-Request-Id', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/test/fail')
      .set('X-Request-Id', 'err-req-400')
      .expect(400);

    expect(res.headers['x-request-id']).toBe('err-req-400');
    expect(res.body.success).toBeUndefined();
    expect(res.body).toEqual({
      message: 'Sample validation error',
      error: 'Bad Request',
      statusCode: 400,
    });
  });

  it('8. does not double-wrap an already wrapped response', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/test/already-wrapped')
      .set('X-Request-Id', 'outer-id')
      .expect(200);

    expect(res.body).toEqual({
      success: true,
      data: { already: true },
      requestId: 'preset-id',
    });
  });

  it('logs both successful and failed requests on finish without logging tokens or passwords', async () => {
    const logSpy = jest.spyOn(Logger.prototype, 'log');

    await request(app.getHttpServer())
      .get('/api/test/ok')
      .set('X-Request-Id', 'log-ok-1')
      .set('Authorization', 'Bearer secret-jwt-token')
      .expect(200);

    await request(app.getHttpServer())
      .get('/api/test/fail')
      .set('X-Request-Id', 'log-fail-1')
      .send({ password: 'SecretPassword1' })
      .expect(400);

    const loggedLines = logSpy.mock.calls.map((args) => String(args[0]));
    const okLog = loggedLines.find((line) => line.includes('[log-ok-1]'));
    const failLog = loggedLines.find((line) => line.includes('[log-fail-1]'));

    expect(okLog).toMatch(/^\[log-ok-1\] GET \/api\/test\/ok 200 \d+ms$/);
    expect(failLog).toMatch(/^\[log-fail-1\] GET \/api\/test\/fail 400 \d+ms$/);

    const allLogs = loggedLines.join('\n');
    expect(allLogs).not.toContain('secret-jwt-token');
    expect(allLogs).not.toContain('SecretPassword1');

    logSpy.mockRestore();
  });

  it('logs req.path without query parameters such as ?access_token=secret123', async () => {
    const logSpy = jest.spyOn(Logger.prototype, 'log');

    await request(app.getHttpServer())
      .get('/api/test/ok?access_token=secret123')
      .set('X-Request-Id', 'query-test-1')
      .expect(200);

    const loggedLines = logSpy.mock.calls.map((args) => String(args[0]));
    const matchingLog = loggedLines.find((line) => line.includes('[query-test-1]'));

    expect(matchingLog).toMatch(/^\[query-test-1\] GET \/api\/test\/ok 200 \d+ms$/);
    expect(loggedLines.join('\n')).not.toContain('secret123');
    expect(loggedLines.join('\n')).not.toContain('access_token');

    logSpy.mockRestore();
  });

  it('replaces an excessively long incoming X-Request-Id with a generated UUID', async () => {
    const longId = 'x'.repeat(150);
    const res = await request(app.getHttpServer())
      .get('/api/test/ok')
      .set('X-Request-Id', longId)
      .expect(200);

    const headerId = res.headers['x-request-id'];
    expect(headerId).not.toBe(longId);
    expect(headerId).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
    );
    expect(res.body.requestId).toBe(headerId);
  });
});
