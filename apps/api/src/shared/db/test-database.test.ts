import { describe, expect, it } from 'vitest';
import { assertTestDatabase, testDatabaseUrl } from './test-database.test-helpers.js';

describe('the database of the e2e tests (task 060)', () => {
  it('TEST_DATABASE_URL, else athletic_test next to DATABASE_URL, else none', () => {
    expect(testDatabaseUrl({ TEST_DATABASE_URL: 'postgres://u:p@h:5/mine_test' })).toBe(
      'postgres://u:p@h:5/mine_test',
    );
    expect(testDatabaseUrl({ DATABASE_URL: 'postgres://u:p@h:5/athletic' })).toBe(
      'postgres://u:p@h:5/athletic_test',
    );
    expect(testDatabaseUrl({})).toBeNull();
  });

  it('a name not ending in _test stops the run, whatever its other spelling', () => {
    expect(assertTestDatabase('postgres://u:p@h/athletic_test')).toBe('athletic_test');
    expect(() => assertTestDatabase('postgres://u:p@h/athletic')).toThrow(/not a test database/);
    expect(() => assertTestDatabase('postgres://u:p@h/athletic_testing')).toThrow();
    expect(() => assertTestDatabase('postgres://u:p@h/')).toThrow();
    // Quoted into `create database "…"`: nothing but letters, digits and underscores gets there.
    expect(() => assertTestDatabase('postgres://u:p@h/a%22%3B%20drop_test')).toThrow();
  });
});
