import {
  CallHandler,
  ExecutionContext,
  Injectable,
  Logger,
  NestInterceptor,
} from '@nestjs/common';
import { Observable, throwError } from 'rxjs';
import { catchError, map } from 'rxjs/operators';

@Injectable()
export class ResponseInterceptor implements NestInterceptor {
  private readonly logger = new Logger('Lifecycle');

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const req = context.switchToHttp().getRequest();
    const requestId: string = req.requestId || 'unknown';
    const isLifecycleDemo = req.method === 'POST' && req.originalUrl === '/api/requests';

    if (isLifecycleDemo) {
      this.logger.log(`[3. Interceptor - Before] Entering ResponseInterceptor`);
    }

    return next.handle().pipe(
      map((data) => {
        if (isLifecycleDemo) {
          this.logger.log(`[6. Interceptor - After] Wrapping successful response`);
        }

        // Prevent double wrapping if data is already in the standard envelope.
        if (
          data &&
          typeof data === 'object' &&
          (data as any).success === true &&
          'requestId' in (data as any)
        ) {
          return data;
        }

        return {
          success: true,
          data,
          requestId,
        };
      }),
      catchError((error) => {
        if (isLifecycleDemo) {
          this.logger.warn(
            `[6. Interceptor - Error] Passing error through without wrapping: ${error?.message || 'Error'}`,
          );
        }
        return throwError(() => error);
      }),
    );
  }
}
