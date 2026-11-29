import { Injectable, Logger, NestMiddleware } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { NextFunction, Request, Response } from 'express';

@Injectable()
export class RequestLoggerMiddleware implements NestMiddleware {
  private readonly logger = new Logger('HTTP');

  use(req: Request, res: Response, next: NextFunction): void {
    const requestId = randomUUID();
    const startTime = Date.now();

    // Attach request ID to request object and response header.
    (req as any).requestId = requestId;
    res.setHeader('X-Request-Id', requestId);

    if (req.method === 'POST' && req.originalUrl === '/api/requests') {
      this.logger.log(
        `[1. Middleware] RequestLoggerMiddleware assigned requestId=${requestId} for ${req.method} ${req.originalUrl}`,
      );
    }

    // Log on response finish so both successful and rejected requests (400, 401, 403, etc.) are logged.
    // Never log passwords, tokens, or Authorization headers.
    res.on('finish', () => {
      const durationMs = Date.now() - startTime;
      this.logger.log(
        `${req.method} ${req.originalUrl} ${res.statusCode} ${durationMs}ms [requestId=${requestId}]`,
      );
    });

    next();
  }
}
