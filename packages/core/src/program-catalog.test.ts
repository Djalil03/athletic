import { describe, expect, it } from 'vitest';
import {
  nearestProgram,
  publishBlockers,
  recommendPrograms,
  validateProgramMeta,
  type CatalogProgram,
} from './program-catalog';

/** Catalogue v1 (SPEC programs 6), in the order the catalogue lists it. */
const V1: (CatalogProgram & { slug: string })[] = [
  { slug: 'fullbody-3', goal: 'mass', sport: 'fitness', level: 'novice', daysPerWeek: [3] },
  { slug: 'upper-lower', goal: 'mass', sport: 'fitness', level: 'intermediate', daysPerWeek: [4] },
  { slug: 'ppl', goal: 'mass', sport: 'fitness', level: 'intermediate', daysPerWeek: [3, 6] },
  { slug: 'strength-5x5', goal: 'strength', sport: 'fitness', level: 'novice', daysPerWeek: [3] },
  { slug: 'fitness-3', goal: 'fitness', sport: 'fitness', level: 'novice', daysPerWeek: [3] },
  {
    slug: 'streetlifting',
    goal: 'sport',
    sport: 'streetlifting',
    level: 'intermediate',
    daysPerWeek: [5],
  },
];
const slugs = (r: { program: { slug: string } }[]) => r.map((x) => x.program.slug);

describe('recommendPrograms (task 033)', () => {
  it('mass, 3 days, under a year → full body first, for its days and level', () => {
    const r = recommendPrograms(V1, { goal: 'mass', days: '3', experience: 'under1' });
    expect(slugs(r)).toEqual(['fullbody-3', 'ppl', 'upper-lower']);
    expect(r.map((x) => x.reason)).toEqual(['daysAndLevel', null, null]);
  });

  it('mass, 4 days, 1–3 years → upper / lower first', () => {
    const r = recommendPrograms(V1, { goal: 'mass', days: '4', experience: '1to3' });
    expect(slugs(r)).toEqual(['upper-lower', 'ppl', 'fullbody-3']);
    expect(r.map((x) => x.score)).toEqual([4, 3, 2]);
  });

  it('5–6 days takes a 6-day way; a level above the athlete gives nothing; ties keep the order', () => {
    const r = recommendPrograms(V1, { goal: 'mass', days: '5-6', experience: '1to3' });
    expect(r[0]).toMatchObject({ program: { slug: 'ppl' }, score: 4, reason: 'daysAndLevel' });
    // A novice: PPL has the days but is above them (2), full body has the level (2).
    const novice = recommendPrograms(V1, { goal: 'mass', days: '5-6', experience: 'under1' });
    expect(novice.map((x) => [x.program.slug, x.score])).toEqual([
      ['fullbody-3', 2],
      ['ppl', 2],
      ['upper-lower', 1],
    ]);
    expect(novice[0].reason).toBe('level');
  });

  it('the goal must match; for sport, the sport too when named', () => {
    expect(
      slugs(recommendPrograms(V1, { goal: 'strength', days: '2', experience: 'over3' })),
    ).toEqual(['strength-5x5']);
    const street = recommendPrograms(V1, {
      goal: 'sport',
      sport: 'streetlifting',
      days: '5-6',
      experience: '1to3',
    });
    expect(street).toEqual([
      expect.objectContaining({
        program: expect.objectContaining({ slug: 'streetlifting' }),
        reason: 'daysAndLevel',
      }),
    ]);
    expect(
      recommendPrograms(V1, {
        goal: 'sport',
        sport: 'armwrestling',
        days: '3',
        experience: '1to3',
      }),
    ).toEqual([]);
  });

  it('only the goal fits: the reason says so', () => {
    const r = recommendPrograms(V1, { goal: 'fitness', days: '5-6', experience: 'over3' });
    expect(r).toEqual([expect.objectContaining({ score: 0, reason: 'goal' })]);
  });
});

describe('the catalogue fields (task 033)', () => {
  const ok = {
    goal: 'mass',
    level: 'novice',
    daysPerWeek: [3, 6],
    sessionMinutes: 60,
    equipment: ['barbell', 'dumbbells'],
  } as const;

  it('checks values; empty fields are fine for a draft', () => {
    expect(validateProgramMeta(ok)).toEqual([]);
    expect(
      validateProgramMeta({
        goal: null,
        level: null,
        daysPerWeek: [],
        sessionMinutes: null,
        equipment: [],
      }),
    ).toEqual([]);
    expect(
      validateProgramMeta({
        goal: 'fun',
        level: 'pro',
        daysPerWeek: [3, 3, 8],
        sessionMinutes: 5,
        equipment: ['spaceship'],
      }),
    ).toEqual([
      'goal:invalid',
      'level:invalid',
      'daysPerWeek.1:duplicate',
      'daysPerWeek.2:out_of_range',
      'sessionMinutes:out_of_range',
      'equipment.0:invalid',
    ]);
  });

  it('publishing needs a goal, a level and the days', () => {
    expect(publishBlockers(ok)).toEqual([]);
    expect(
      publishBlockers({
        goal: null,
        level: null,
        daysPerWeek: [],
        sessionMinutes: null,
        equipment: [],
      }),
    ).toEqual(['goal:required', 'level:required', 'daysPerWeek:required']);
  });
});

describe('the pick never ends empty (task 062)', () => {
  it('no way with the days asked for: the nearest one, and how far it is', () => {
    const [first] = recommendPrograms(V1, { goal: 'strength', days: '4', experience: 'under1' });
    expect(first).toMatchObject({ daysGap: { offered: 3, wanted: '4' }, otherGoal: false });
    const five = recommendPrograms(V1, { goal: 'mass', days: '5-6', experience: '1to3' });
    expect(five[0]?.daysGap).toBeNull(); // ppl has a 6-day way
  });

  it('a goal without programmes: the nearest of the others, flagged', () => {
    const none = { goal: 'sport', sport: 'armwrestling', days: '3', experience: '1to3' } as const;
    expect(recommendPrograms(V1, none)).toEqual([]);
    const near = nearestProgram(V1, none);
    expect(near).toMatchObject({ otherGoal: true });
    expect(near?.program.daysPerWeek).toContain(3);
    expect(nearestProgram([], none)).toBeNull();
  });
});
