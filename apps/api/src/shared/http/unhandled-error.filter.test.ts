import { DrizzleQueryError } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { withoutParams } from './unhandled-error.filter.js';

describe('withoutParams (task 059)', () => {
  it('a failed query keeps its SQL and the database message, loses the parameters', () => {
    const error = new DrizzleQueryError(
      'select * from foods where name = $1',
      ['курица с рисом'],
      new Error('relation "foods" does not exist'),
    );
    const safe = withoutParams(error) as Error;
    expect(safe.message).toBe(
      'Failed query: select * from foods where name = $1\ncause: relation "foods" does not exist',
    );
    expect(safe.stack).not.toContain('курица');
    expect(safe.stack).toMatch(/^Error: Failed query[\s\S]*\n {4}at /);
  });

  it('any other error is passed on as it is', () => {
    const error = new Error('boom');
    expect(withoutParams(error)).toBe(error);
  });
});
