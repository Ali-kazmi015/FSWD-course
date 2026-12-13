import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { Request, Response } from 'express';

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const res = ctx.getResponse<Response>();
    const req = ctx.getRequest<Request>();

    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;

    let message = 'Internal server error';
    if (exception instanceof HttpException) {
      const responseBody = exception.getResponse();
      if (typeof responseBody === 'string') {
        message = responseBody;
      } else if (responseBody && typeof responseBody === 'object') {
        const msg = (responseBody as any).message;
        message = Array.isArray(msg) ? msg.join(', ') : msg || exception.message;
      }
    } else if (exception instanceof Error) {
      message = exception.message;
    }

    console.log(`[Exception Filter] ${status} ${req.method} ${req.originalUrl} - ${message}`);

    res.status(status).json({
      success: false,
      statusCode: status,
      path: req.originalUrl,
      timestamp: new Date().toISOString(),
      message,
    });
  }
}
