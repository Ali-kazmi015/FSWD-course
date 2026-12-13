import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

// Wraps every successful controller response in { success: true, data, requestId }.
@Injectable()
export class ResponseInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest();
    const requestId: string = request.requestId || 'unknown';

    // map() only runs when the route succeeds; thrown exceptions skip map() and stay unwrapped.
    return next.handle().pipe(
      map((data) => {
        // Prevent double wrapping if a handler already returned the envelope.
        if (
          data &&
          typeof data === 'object' &&
          (data as any).success === true &&
          'data' in (data as any) &&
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
    );
  }
}
