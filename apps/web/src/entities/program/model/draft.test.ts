import { describe, expect, it } from 'vitest';
import {
  defaultMethod,
  defaultRule,
  emptyProgram,
  newSession,
  newSlot,
  programInputOf,
  reviewedSlotUids,
  validateProgramForm,
  withVariants,
  type ProgramForm,
} from './draft';

const program = (): ProgramForm => ({
  ...emptyProgram(),
  variants: ['strength', 'volume'],
  progression: {
    strength: { type: 'waveReview', increments: [2.5, 5] },
    volume: { type: 'none' },
  },
});

describe('progression in the programme draft', () => {
  it('a new variant gets no increases; renaming keeps the method, removing drops it', () => {
    const next = withVariants(program(), [
      { name: 'power', from: 'strength' },
      { name: 'endurance', from: null },
    ]);
    expect(next.progression).toEqual({
      power: { type: 'waveReview', increments: [2.5, 5] },
      endurance: { type: 'none' },
    });
  });

  it('a rename onto the other variant is not applied: nothing is lost', () => {
    const f = program();
    expect(
      withVariants(f, [
        { name: 'strength', from: 'strength' },
        { name: 'strength', from: 'volume' },
      ]),
    ).toBe(f);
  });

  it('sends a method for every variant, none where the form has none', () => {
    const f = { ...program(), variants: ['strength', 'volume', 'peak'] };
    expect(programInputOf(f).progression).toEqual({
      strength: { type: 'waveReview', increments: [2.5, 5] },
      volume: { type: 'none' },
      peak: { type: 'none' },
    });
  });

  it('switching to the wave review starts with core’s 2,5 and 5, a fresh list each time', () => {
    const steps = () => {
      const m = defaultMethod('waveReview');
      return m.type === 'waveReview' ? m.increments : null;
    };
    expect(steps()).toEqual([2.5, 5]);
    // Not one shared array: changing a variant's list never touches another's.
    expect(steps()).not.toBe(steps());
    expect(emptyProgram().progression).toEqual({ strength: { type: 'none' } });
  });

  it('checks the steps like the API: 3 kg is not a multiple of 1,25', () => {
    const f: ProgramForm = {
      ...program(),
      progression: {
        ...program().progression,
        strength: { type: 'waveReview', increments: [2.5, 3] },
      },
    };
    expect(validateProgramForm(f)['progression.strength.increments.1']).toBe('not_a_multiple');
    expect(validateProgramForm(program())['progression.strength.increments.1']).toBeUndefined();
  });

  it('a double variant marks a slot with a 1RM rule at that rule (task 031)', () => {
    const f: ProgramForm = {
      ...program(),
      variants: ['mass'],
      progression: { mass: { type: 'double' } },
      sessions: [
        {
          ...newSession('A'),
          exercises: [
            { ...newSlot(['mass'], 'ex-1'), rules: { mass: defaultRule('double') } },
            newSlot(['mass'], 'ex-2'),
          ],
        },
      ],
    };
    const errors = validateProgramForm(f);
    expect(errors['sessions.0.exercises.1.rules.mass']).toBe('rule_mismatch');
    expect(errors['sessions.0.exercises.0.rules.mass']).toBeUndefined();
  });
});

describe('reviewedSlotUids', () => {
  const variants = ['strength', 'volume'];
  const slot = (exerciseId: string, patch: Partial<ReturnType<typeof newSlot>> = {}) => ({
    ...newSlot(variants, exerciseId),
    ...patch,
  });

  it('main slots without a pause or tempo, the first of each exercise', () => {
    const pullUp = slot('pull-up');
    const dipsAccessory = slot('dip', { role: 'accessory' });
    const pausedSquat = slot('squat', { pause: { seconds: 2, at: 'bottom' } });
    const tempoBench = slot('bench', { tempo: '3-1-1-0' });
    const dips = slot('dip');
    const pullUpAgain = slot('pull-up');
    const f: ProgramForm = {
      ...program(),
      sessions: [
        { ...newSession('A'), exercises: [pullUp, dipsAccessory, pausedSquat] },
        { ...newSession('B'), exercises: [tempoBench, dips, pullUpAgain] },
      ],
    };
    expect([...reviewedSlotUids(f, 'strength')]).toEqual([pullUp.uid, dips.uid]);
    // No wave review in the volume variant: nothing to mark.
    expect(reviewedSlotUids(f, 'volume').size).toBe(0);
  });
});
