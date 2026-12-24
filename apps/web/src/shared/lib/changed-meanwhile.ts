import { ApiError } from '../api';

/** 409 `changed_meanwhile`: the record was saved by someone else after the form was opened (063). */
export const isChangedMeanwhile = (error: unknown): boolean =>
  error instanceof ApiError && error.status === 409 && error.message === 'changed_meanwhile';
