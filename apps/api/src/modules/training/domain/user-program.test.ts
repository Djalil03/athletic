import { describe, expect, it } from 'vitest';
import { ProgramHasNoSessionsError, ProgramNotFoundError, UnknownVariantError } from './errors.js';
import { TEMPLATE, userProgram } from './fixtures.test-helpers.js';
import { UserProgram } from './user-program.js';

const where = (up: UserProgram) => ({
  block: up.position.block,
  week: up.position.week,
  next: up.nextSessionPosition,
  status: up.status,
});

describe('UserProgram.advance', () => {
  it('moves to the next session inside the week', () => {
    const up = userProgram();
    up.advance(TEMPLATE);
    expect(where(up)).toEqual({ block: 0, week: 0, next: 1, status: 'active' });
  });

  it('after the last session of the week starts the next week', () => {
    const up = userProgram({ nextSessionPosition: 1 });
    up.advance(TEMPLATE);
    expect(where(up)).toEqual({ block: 0, week: 1, next: 0, status: 'active' });
  });

  it('after the last week of a block starts the next block', () => {
    const up = userProgram({ week: 1, nextSessionPosition: 1 });
    up.advance(TEMPLATE);
    expect(where(up)).toEqual({ block: 1, week: 0, next: 0, status: 'active' });
  });

  it('after the last session of the last block finishes the programme', () => {
    const up = userProgram({ block: 1, week: 1, nextSessionPosition: 1 });
    up.advance(TEMPLATE);
    expect(where(up)).toEqual({ block: 2, week: 0, next: 0, status: 'finished' });
    expect(up.isActive).toBe(false);
  });

  it('walks the whole programme in sessions × weeks × blocks steps', () => {
    const up = userProgram();
    for (let i = 0; i < 2 * 2 * 2 - 1; i++) up.advance(TEMPLATE);
    expect(up.isActive).toBe(true);
    up.advance(TEMPLATE);
    expect(up.status).toBe('finished');
  });
});

describe('UserProgram', () => {
  it('picks the session by position, wrapping around the week', () => {
    expect(userProgram({ nextSessionPosition: 1 }).currentSession(TEMPLATE).key).toBe('B');
    expect(userProgram({ nextSessionPosition: 2 }).currentSession(TEMPLATE).key).toBe('A');
    expect(() => userProgram().currentSession({ sessions: [] })).toThrow(ProgramHasNoSessionsError);
  });

  it('uses the chosen exercise for an "of choice" slot', () => {
    const up = userProgram({ choices: { b1: 'squat' } });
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
