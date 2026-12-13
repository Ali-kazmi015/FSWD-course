import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ResponseInterceptor } from './common/interceptors/response.interceptor';

// Shared setup used by both the real server (main.ts) and automated tests.
export function configureApp(app: INestApplication): void {
  // Every route starts with /api (for example: /api/auth/login).
  app.setGlobalPrefix('api');

  // Automatically validate incoming request bodies and query parameters.
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,

    }),
  );

  // Wrap successful JSON responses in { success: true, data, requestId }.
  app.useGlobalInterceptors(new ResponseInterceptor());
}
