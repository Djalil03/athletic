import {
  BadRequestException,
  Catch,
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  NotFoundException,
  UnauthorizedException,
  type ArgumentsHost,
  type ExceptionFilter,
} from '@nestjs/common';
import type { Response } from 'express';
import { DomainError, type DomainErrorKind } from '../kernel/index.js';

/** Nest has no class of its own for 429; this one gives the same body shape as the others. */
class TooManyRequestsException extends HttpException {
  constructor(message = 'Too Many Requests') {
    super(
      { message, error: 'Too Many Requests', statusCode: HttpStatus.TOO_MANY_REQUESTS },
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }
}

const EXCEPTION: Record<DomainErrorKind, new (message?: string) => HttpException> = {
  invalid: BadRequestException,
  notFound: NotFoundException,
  conflict: ConflictException,
  unauthorized: UnauthorizedException,
  forbidden: ForbiddenException,
  tooMany: TooManyRequestsException,
};

/** Domain errors → the HTTP status and body Nest would give for the matching HttpException. */
@Catch(DomainError)
export class DomainErrorFilter implements ExceptionFilter<DomainError> {
  catch(error: DomainError, host: ArgumentsHost): void {
    const Exception = EXCEPTION[error.kind];
    const http = error.code === null ? new Exception() : new Exception(error.code);
    const body = http.getResponse() as Record<string, unknown>;
    const response = host.switchToHttp().getResponse<Response>();
    if (error.retryAfterSeconds !== undefined)
      response.setHeader('Retry-After', String(error.retryAfterSeconds));
    response
      .status(http.getStatus())
      .json(error.details === undefined ? body : { ...body, details: error.details });
  }
}
