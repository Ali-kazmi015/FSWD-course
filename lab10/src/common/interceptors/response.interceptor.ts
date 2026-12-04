import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

@Injectable()
export class ResponseInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const req = context.switchToHttp().getRequest();
    const start = Date.now();
    console.log(`[3. Interceptor - Before] ${req.method} ${req.originalUrl}`);

    return next.handle().pipe(
      map((data) => {
        const durationMs = Date.now() - start;
        console.log(
          `[6. Interceptor - After] ${req.method} ${req.originalUrl} (${durationMs}ms)`,
        );
        return {
          success: true,
          timestamp: new Date().toISOString(),
          durationMs,
          data,
        };
      }),
    );
  }
}
