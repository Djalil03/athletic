/**
 * A broken business rule. Domain code throws these; `shared/http` turns them into HTTP errors
 * with the same codes the API has always returned (`email_taken` → 409, …).
 */
export type DomainErrorKind = 'invalid' | 'notFound' | 'conflict' | 'unauthorized';

export abstract class DomainError extends Error {
  abstract readonly kind: DomainErrorKind;

  /** `code` is the string clients translate; null → the bare HTTP status text. */
  constructor(readonly code: string | null) {
    super(code ?? 'domain error');
    this.name = new.target.name;
  }
}
