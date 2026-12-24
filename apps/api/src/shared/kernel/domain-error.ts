/**
 * A broken business rule. Domain code throws these; `shared/http` turns them into HTTP errors
 * with the same codes the API has always returned (`email_taken` → 409, …).
 */
export type DomainErrorKind =
  'invalid' | 'notFound' | 'conflict' | 'unauthorized' | 'forbidden' | 'tooMany';

export abstract class DomainError extends Error {
  abstract readonly kind: DomainErrorKind;

  /** Answered with a Retry-After header, in seconds (429 of a limit on attempts, task 060). */
  readonly retryAfterSeconds?: number;

  /**
   * `code` is the string clients translate; null → the bare HTTP status text.
   * `details` (field errors, where a thing is used, …) is sent along as `details`.
   */
  constructor(
    readonly code: string | null,
    readonly details?: unknown,
  ) {
    super(code ?? 'domain error');
    this.name = new.target.name;
  }
}

/**
 * A save over a record that changed after the form was opened (task 063): the admin's form carries
 * the `updatedAt` it was opened with, and the server refuses to write over a newer one.
 */
export class ChangedMeanwhileError extends DomainError {
  readonly kind = 'conflict' as const;
  constructor() {
    super('changed_meanwhile');
  }
}
