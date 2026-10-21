import { describe, expect, it } from 'vitest';
import { ProgramNotFoundError, UnknownVariantError } from './errors.js';
import { TEMPLATE, userProgram } from './fixtures.test-helpers.js';
import { UserProgram } from './user-program.js';

// TEMPLATE: sessions A and B, 2 weeks per block, 2 blocks.
const where = (up: UserProgram) => ({
  block: up.position.block,
  week: up.position.week,
  status: up.status,
});
const TODAY = '2026-10-21';

describe('UserProgram.week', () => {
  it('any order: B done first, A is next', () => {
    const w = userProgram().week(TEMPLATE, { done: ['session-b'], skipped: [] }, TODAY);
    expect(w.next).toBe('session-a');
    expect(w.complete).toBe(false);
  });

  it('done and skipped together close it', () => {
    const w = userProgram().week(TEMPLATE, { done: ['session-a'], skipped: ['session-b'] }, TODAY);
    expect(w).toMatchObject({ next: null, complete: true });
  });

  it('drags on 10 days after its first workout', () => {
    const up = userProgram();
    up.startWeek('2026-10-11');
    up.startWeek('2026-10-15'); // a later workout does not move the start
    expect(up.weekStartedOn).toBe('2026-10-11');
    expect(up.week(TEMPLATE, { done: ['session-a'], skipped: [] }, TODAY).stalled).toBe(true);
  });
});

describe('UserProgram.closeWeek', () => {
  it('starts the next week and forgets when this one started', () => {
    const up = userProgram();
    up.startWeek('2026-10-11');
    up.closeWeek(TEMPLATE);
    expect(where(up)).toEqual({ block: 0, week: 1, status: 'active' });
    expect(up.weekStartedOn).toBeNull();
  });

  it('after the last week of a block starts the next block', () => {
    const up = userProgram({ week: 1 });
    up.closeWeek(TEMPLATE);
    expect(where(up)).toEqual({ block: 1, week: 0, status: 'active' });
  });

  it('after the last week of the last block finishes the programme', () => {
    const up = userProgram({ block: 1, week: 1 });
    up.closeWeek(TEMPLATE);
    expect(where(up)).toEqual({ block: 2, week: 0, status: 'finished' });
    expect(up.isActive).toBe(false);
  });

  it('walks the whole programme in weeks × blocks steps', () => {
    const up = userProgram();
    for (let i = 0; i < 2 * 2 - 1; i++) up.closeWeek(TEMPLATE);
    expect(up.isActive).toBe(true);
    up.closeWeek(TEMPLATE);
    expect(up.status).toBe('finished');
  });

  it('knows the week before the current one', () => {
    expect(userProgram().previousWeek(TEMPLATE)).toBeNull();
    expect(userProgram({ week: 1 }).previousWeek(TEMPLATE)).toEqual({ block: 0, week: 0 });
    expect(userProgram({ block: 1 }).previousWeek(TEMPLATE)).toEqual({ block: 0, week: 1 });
  });
});

describe('UserProgram', () => {
  it('finds a session of the template by id', () => {
    expect(userProgram().session(TEMPLATE, 'session-b')?.key).toBe('B');
    expect(userProgram().session(TEMPLATE, 'nope')).toBeNull();
  });

  it('uses the exercise of their version for a slot', () => {
    const up = userProgram({ overrides: { slots: { b1: { exerciseId: 'squat' } }, added: [] } });
    expect(up.exerciseFor({ id: 'b1', exerciseId: 'leg-press' })).toBe('squat');
    expect(up.exerciseFor({ id: 'a1', exerciseId: 'pull-up' })).toBe('pull-up');
  });

  it('abandon() ends it', () => {
    const up = userProgram();
    up.abandon();
    expect(up.status).toBe('abandoned');
  });

  it('can be started only when visible and the variant exists', () => {
    expect(() => UserProgram.assertStartable(TEMPLATE, 'user', 'strength')).not.toThrow();
    expect(() => UserProgram.assertStartable(null, 'user', 'strength')).toThrow(
      ProgramNotFoundError,
    );
    const someoneElses = { ...TEMPLATE, ownerId: 'other' };
    expect(() => UserProgram.assertStartable(someoneElses, 'user', 'strength')).toThrow(
      ProgramNotFoundError,
    );
    expect(() => UserProgram.assertStartable(TEMPLATE, 'user', 'volume')).toThrow(
      UnknownVariantError,
    );
  });
});
