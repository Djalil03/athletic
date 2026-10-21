import { DomainError } from '../../../shared/kernel/index.js';

export class ProgramNotFoundError extends DomainError {
  readonly kind = 'notFound';
  constructor() {
    super('program_not_found');
  }
}
