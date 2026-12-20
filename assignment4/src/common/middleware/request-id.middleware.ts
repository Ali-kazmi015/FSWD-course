import { Injectable, Logger, NestMiddleware } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { NextFunction, Request, Response } from 'express';

const MAX_REQUEST_ID_LENGTH = 100;

// Runs before guards, pipes, and controllers on every incoming HTTP request.
@Injectable()
export class RequestIdMiddleware implements NestMiddleware {
  private readonly logger = new Logger('HTTP');

  use(req: Request, res: Response, next: NextFunction): void {
    // Reuse incoming X-Request-Id only if it is a non-empty string within the max length.
    const incomingHeader = req.headers['x-request-id'];
    const trimmedHeader =
      typeof incomingHeader === 'string' ? incomingHeader.trim() : '';

    const requestId =
      trimmedHeader.length > 0 && trimmedHeader.length <= MAX_REQUEST_ID_LENGTH
        ? trimmedHeader
        : randomUUID();

    // Store requestId on the request so ResponseInterceptor can read it later.
    (req as any).requestId = requestId;

    // Return the same requestId to the caller in the X-Request-Id response header.
    res.setHeader('X-Request-Id', requestId);

    const startTime = Date.now();

    // Log once the response finishes using req.path (without query parameters)
    // so secrets in URLs, passwords, tokens, or request bodies are never logged.
    res.on('finish', () => {
      const durationMs = Date.now() - startTime;
      this.logger.log(
        `[${requestId}] ${req.method} ${req.path} ${res.statusCode} ${durationMs}ms`,
      );
    });

    next();
  }
}
