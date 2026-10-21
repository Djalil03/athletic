import {
  BadRequestException,
  Catch,
  ConflictException,
  NotFoundException,
  UnauthorizedException,
  type ArgumentsHost,
  type ExceptionFilter,
  type HttpException,
} from '@nestjs/common';
import type { Response } from 'express';
import { DomainError, type DomainErrorKind } from '../kernel/index.js';

const EXCEPTION: Record<DomainErrorKind, new (message?: string) => HttpException> = {
  invalid: BadRequestException,
  notFound: NotFoundException,
  conflict: ConflictException,
  unauthorized: UnauthorizedException,
};

/** Domain errors → the HTTP status and body Nest would give for the matching HttpException. */
@Catch(DomainError)
export class DomainErrorFilter implements ExceptionFilter<DomainError> {
  catch(error: DomainError, host: ArgumentsHost): void {
    const Exception = EXCEPTION[error.kind];
    const http = error.code === null ? new Exception() : new Exception(error.code);
    const body = http.getResponse() as Record<string, unknown>;
    host
      .switchToHttp()
      .getResponse<Response>()
      .status(http.getStatus())
      .json(error.details === undefined ? body : { ...body, details: error.details });
  }
}
