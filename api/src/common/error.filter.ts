import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { Response } from 'express';

/**
 * Every error leaves the API in one shape:
 * { statusCode, code, message, requestId, errors? }   (errors lists each invalid field)
 */
@Catch()
export class ErrorFilter implements ExceptionFilter {
  private log = new Logger('Error');

  catch(error: unknown, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse<Response>();
    const requestId = res.getHeader('x-request-id');
    let status = 500;
    let message = 'Something went wrong';
    let errors: string[] | undefined;

    if (error instanceof HttpException) {
      status = error.getStatus();
      const body = error.getResponse();
      const detail = typeof body === 'string' ? body : (body as { message?: string | string[] }).message;
      if (Array.isArray(detail)) {
        errors = detail;
        message = 'Invalid input';
      } else message = detail ?? error.message;
    } else if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      status = 409;
      message = 'Already exists';
    } else if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
      status = 404;
      message = 'Not found';
    } else {
      // Errors from Express itself, such as a request body that is too large
      const code = (error as { statusCode?: number }).statusCode;
      if (code && code >= 400 && code < 500) {
        status = code;
        message = 'Invalid request';
      } else this.log.error(`id=${requestId} ${error instanceof Error ? error.stack : String(error)}`);
    }

    // Internal details are logged above and never sent to the client
    res.status(status).json({ statusCode: status, code: HttpStatus[status] ?? 'ERROR', message, requestId, errors });
  }
}
