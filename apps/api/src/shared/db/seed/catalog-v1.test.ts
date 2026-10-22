import {
  recommendPrograms,
  validateProgression,
  validateRule,
  type ProgramAnswers,
} from '@athletic/core';
import { describe, expect, it } from 'vitest';
import { CATALOG_V1 } from './catalog-v1.js';
import facts from './catalog-v1.exercises.json' with { type: 'json' };
import type { SeedProgram } from './streetlifting.js';

/**
 * Catalogue v1 (task 034) against the exercises as the catalogue has them — a snapshot of the
 * imported set (catalog-v1.exercises.json; the e2e test checks it against the database).
 */
type Facts = Record<
  string,
  { equipment: string[]; primaryMuscles: string[]; secondaryMuscles: string[] }
>;
const EXERCISES = facts as Facts;

/** The muscles the volume is counted for (SPEC programs 6: 10–20 work sets a week). */
export const VOLUME_GROUPS = {
  chest: ['chest'],
  back: ['lats', 'upper-back'],
  shoulders: ['front-delts', 'side-delts', 'rear-delts'],
  quads: ['quads'],
  hamstrings: ['hamstrings'],
  glutes: ['glutes'],
  biceps: ['biceps', 'brachioradialis'],
  triceps: ['triceps'],
} as const;
type Group = keyof typeof VOLUME_GROUPS;

/**
 * Work sets a week per group: a primary muscle counts the set, a secondary half of it. A week of
 * the programme is one pass through its sessions; with fewer sessions than days a week (A / B on
 * three days) a calendar week has days / sessions passes.
 */
export function weeklyVolume(p: SeedProgram): Record<Group, number> {
  const variant = p.variants[0];
  const passes = p.meta.daysPerWeek[0] / p.sessions.length;
  const out = Object.fromEntries(Object.keys(VOLUME_GROUPS).map((g) => [g, 0])) as Record<
    Group,
    number
  >;
  for (const s of p.sessions)
    for (const e of s.exercises) {
      const f = EXERCISES[e.exercise];
      const sets = e.rules[variant].sets;
      for (const [g, muscles] of Object.entries(VOLUME_GROUPS) as [Group, readonly string[]][]) {
        const share = f.primaryMuscles.some((m) => muscles.includes(m))
          ? 1
          : f.secondaryMuscles.some((m) => muscles.includes(m))
            ? 0.5
            : 0;
        out[g] += share * sets * passes;
      }
    }
  return out;
}

const MASS = CATALOG_V1.filter((p) => p.meta.goal === 'mass');

describe('catalogue v1 (task 034)', () => {
  it('programmes for mass: 10–20 work sets a week on every main muscle', () => {
    const table = Object.fromEntries(MASS.map((p) => [p.slug, weeklyVolume(p)]));
    for (const [slug, volume] of Object.entries(table))
      for (const [group, sets] of Object.entries(volume)) {
        expect({ slug, group, ok: sets >= 10 && sets <= 20, sets }).toMatchObject({ ok: true });
      }
  });

  it('every slot: an exercise of the catalogue and 2–4 alternatives, one at least with other equipment', () => {
    for (const p of CATALOG_V1)
      for (const s of p.sessions)
        for (const e of s.exercises) {
          const own = EXERCISES[e.exercise];
          expect(own, e.exercise).toBeDefined();
          const alts = e.alternatives ?? [];
          expect(alts.length, `${p.slug} ${e.exercise}`).toBeGreaterThanOrEqual(2);
          expect(alts.length, `${p.slug} ${e.exercise}`).toBeLessThanOrEqual(4);
          expect(alts).not.toContain(e.exercise);
          for (const a of alts) expect(EXERCISES[a], a).toBeDefined();
          const other = alts.filter((a) => EXERCISES[a].equipment.join() !== own.equipment.join());
          expect(other.length, `${p.slug} ${e.exercise}`).toBeGreaterThan(0);
        }
  });

  it('rules fit the method: double or linear, checked by core like the admin editor', () => {
    for (const p of CATALOG_V1) {
      const slots = p.sessions.flatMap((s, si) =>
        s.exercises.map((e, ei) => ({
          path: `sessions.${String(si)}.exercises.${String(ei)}`,
          rules: e.rules,
        })),
      );
      expect(validateProgression(p.progression, p.variants, slots)).toEqual([]);
      for (const s of slots)
        for (const r of Object.values(s.rules)) expect(validateRule(r)).toEqual([]);
      expect(new Set(p.sessions.map((s) => s.key)).size).toBe(p.sessions.length);
      expect(p.meta.published).toBe(false);
    }
  });

  it('the pick on these programmes puts the expected one first (task 033)', () => {
    const catalogue = CATALOG_V1.map((p) => ({ slug: p.slug, sport: p.sport, ...p.meta }));
    const first = (a: ProgramAnswers) => recommendPrograms(catalogue, a)[0]?.program.slug;
    expect(first({ goal: 'mass', days: '3', experience: 'under1' })).toBe('fullbody-3');
    expect(first({ goal: 'mass', days: '4', experience: '1to3' })).toBe('upper-lower');
    expect(first({ goal: 'mass', days: '5-6', experience: 'over3' })).toBe('ppl-6');
    expect(first({ goal: 'mass', days: '3', experience: '1to3' })).toBe('ppl-3');
    expect(first({ goal: 'strength', days: '3', experience: 'under1' })).toBe('strength-5x5');
    expect(first({ goal: 'fitness', days: '3', experience: 'under1' })).toBe('fitness-3');
  });

  it('the fitness programme pairs its accessories in supersets', () => {
    const groups = CATALOG_V1.find((p) => p.slug === 'fitness-3')!.sessions.flatMap((s) =>
      s.exercises.map((e) => e.groupId).filter(Boolean),
    );
    expect(groups.length).toBeGreaterThanOrEqual(4);
  });
});
