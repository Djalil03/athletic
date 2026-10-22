import { describe, expect, it } from 'vitest';
import {
  categoryOf,
  equipmentOf,
  fieldsOf,
  musclesOf,
  slugOf,
  type SourceExercise,
} from './free-exercise-db.js';

const ex = (patch: Partial<SourceExercise>): SourceExercise => ({
  id: 'X',
  name: 'X',
  force: null,
  level: 'beginner',
  mechanic: null,
  equipment: null,
  primaryMuscles: [],
  secondaryMuscles: [],
  instructions: [],
  category: 'strength',
  images: [],
  ...patch,
});

describe('free-exercise-db mapping (task 024)', () => {
  it('slugs from the name', () => {
    expect(slugOf('3/4 Sit-Up')).toBe('3-4-sit-up');
    expect(slugOf("Farmer's Walk")).toBe('farmer-s-walk');
    expect(slugOf('Clean and Jerk')).toBe('clean-and-jerk');
    expect(slugOf('Dips - Triceps Version')).toBe('dips-triceps-version');
  });

  it('olympic weightlifting is "olympic"', () => {
    expect(categoryOf('olympic weightlifting')).toBe('olympic');
    expect(categoryOf('stretching')).toBe('stretching');
  });

  it('equipment in our words; pull-ups and dips need their bars', () => {
    expect(equipmentOf(ex({ name: 'Pullups', equipment: 'body only' }))).toEqual([
      'body-only',
      'pull-up-bar',
    ]);
    expect(equipmentOf(ex({ name: 'Parallel Bar Dip', equipment: 'other' }))).toEqual([
      'other',
      'dip-bars',
    ]);
    // A machine or a cable stays just that.
    expect(equipmentOf(ex({ name: 'Close-Grip Front Lat Pulldown', equipment: 'cable' }))).toEqual([
      'cable',
    ]);
    expect(equipmentOf(ex({ name: 'Bench Dips', equipment: 'body only' }))).toEqual(['body-only']);
    expect(equipmentOf(ex({ name: 'Weighted Pull Ups', equipment: 'other' }))).toEqual([
      'other',
      'pull-up-bar',
    ]);
    expect(equipmentOf(ex({ name: 'Mixed Grip Chin', equipment: 'other' }))).toContain(
      'pull-up-bar',
    );
    // Not on a bar despite the name.
    expect(equipmentOf(ex({ name: 'Hanging Bar Good Morning', equipment: 'barbell' }))).toEqual([
      'barbell',
    ]);
    expect(equipmentOf(ex({ name: 'Chin To Chest Stretch' }))).toEqual([]);
    expect(equipmentOf(ex({ equipment: 'e-z curl bar' }))).toEqual(['ez-bar']);
    expect(equipmentOf(ex({ equipment: null }))).toEqual([]);
    expect(() => equipmentOf(ex({ equipment: 'spaceship' }))).toThrow(/unknown equipment/);
  });

  it('muscles: the table of SPEC I2, shoulders and forearms by the movement', () => {
    expect(
      musclesOf(
        ex({ primaryMuscles: ['quadriceps'], secondaryMuscles: ['abdominals', 'middle back'] }),
      ).secondary,
    ).toEqual(['core', 'upper-back']);
    const shoulder = (name: string, force: string | null = 'push') =>
      musclesOf(ex({ name, force, primaryMuscles: ['shoulders'] })).primary[0];
    expect(shoulder('Side Lateral Raise')).toBe('side-delts');
    expect(shoulder('Upright Barbell Row', 'pull')).toBe('side-delts');
    expect(shoulder('Bent Over Low-Pulley Side Lateral', 'pull')).toBe('rear-delts');
    expect(shoulder('Face Pull', 'pull')).toBe('rear-delts');
    expect(shoulder('Reverse Flyes', 'pull')).toBe('rear-delts');
    expect(shoulder('Barbell Shoulder Press')).toBe('front-delts');
    // A row's shoulders are the rear delts.
    expect(
      musclesOf(ex({ name: 'Seated Cable Rows', force: 'pull', secondaryMuscles: ['shoulders'] }))
        .secondary,
    ).toEqual(['rear-delts']);
    const forearm = (name: string) =>
      musclesOf(ex({ name, primaryMuscles: ['forearms'] })).primary[0];
    expect(forearm('Hammer Curls')).toBe('brachioradialis');
    expect(forearm('Reverse Barbell Curl')).toBe('brachioradialis');
    expect(forearm('Palms-Down Wrist Curl Over A Bench')).toBe('forearm-extensors');
    expect(forearm('Palms-Up Barbell Wrist Curl Over A Bench')).toBe('forearm-flexors');
    expect(forearm("Farmer's Walk")).toBe('forearm-flexors');
  });

  it('a muscle is never both primary and secondary; every by-movement case is listed', () => {
    const m = musclesOf(
      ex({
        name: 'Hammer Curls',
        primaryMuscles: ['biceps'],
        secondaryMuscles: ['biceps', 'forearms'],
      }),
    );
    expect(m.secondary).toEqual(['brachioradialis']);
    expect(m.decisions).toEqual([
      expect.objectContaining({ role: 'secondary', from: 'forearms', to: 'brachioradialis' }),
    ]);
  });

  it('weighted body-weight lifts: pull-ups and dips on bars only', () => {
    expect(fieldsOf(ex({ id: 'Pullups', name: 'Pullups' })).bodyweightLoaded).toBe(true);
    expect(fieldsOf(ex({ id: 'Bench_Dips', name: 'Bench Dips' })).bodyweightLoaded).toBe(false);
    expect(fieldsOf(ex({ id: 'Pushups', name: 'Pushups' })).bodyweightLoaded).toBe(false);
  });
});
