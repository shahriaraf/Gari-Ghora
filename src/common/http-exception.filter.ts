import { ArgumentsHost, Catch, ExceptionFilter, HttpException, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Response } from 'express';

/** Every error leaves the API as { statusCode, code, message }. */
@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger('Errors');

  catch(error: unknown, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse<Response>();
    const { statusCode, code, message } = this.normalize(error);
    res.status(statusCode).json({ statusCode, code, message });
  }

  private normalize(error: unknown): { statusCode: number; code: string; message: string } {
    if (error instanceof HttpException) {
      const statusCode = error.getStatus();
      const body = error.getResponse() as { code?: string; message?: string };
      return {
        statusCode,
        code: body.code ?? (statusCode === 404 ? 'NOT_FOUND' : 'BAD_REQUEST'),
        message: body.message ?? error.message,
      };
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return { statusCode: 409, code: 'CONFLICT', message: 'This action conflicts with another one' };
    }
    // Errors raised by the body parser (malformed JSON, payload too large).
    const status = (error as { status?: number })?.status;
    if (status && status >= 400 && status < 500) {
      return { statusCode: status, code: 'BAD_REQUEST', message: 'Invalid request body' };
    }
    this.logger.error(error instanceof Error ? error.stack : String(error));
    return { statusCode: 500, code: 'INTERNAL_ERROR', message: 'Something went wrong' };
  }
}
