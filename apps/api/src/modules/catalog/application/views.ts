import {
  programCycle,
  type CycleWeek,
  type Locale,
  type ProgramGoal,
  type ProgramLevel,
  type ProgramProgression,
  type RecommendReason,
} from '@athletic/core';
import { pickTranslation, type Id } from '../../../shared/kernel/index.js';
import type { Exercise } from '../domain/exercise.js';
import type { Program, ProgramHeader, SessionSlot } from '../domain/program.js';

/** Catalogue content in one language (missing translation → Russian → any → slug). */

export interface ExerciseView {
  id: Id;
  slug: string;
  name: string;
  technique: string | null;
  equipment: string[];
  primaryMuscles: string[];
  secondaryMuscles: string[];
  movements: string[];
  bodyweightLoaded: boolean;
  repTolerance: number;
  /** compound / isolation: the rest target and the warm-up go by it (task 048). */
  mechanic: Exercise['mechanic'];
}

export interface ProgramSummaryView {
  id: Id;
  slug: string;
  tier: ProgramHeader['tier'];
  sport: string;
  name: string;
  description: string | null;
  variants: string[];
  weeksPerBlock: number;
  /** null: endless (task 037). */
  blocks: number | null;
  sessionsPerWeek: number;
  /** The catalogue card (task 033). */
  goal: ProgramGoal | null;
  level: ProgramLevel | null;
  daysPerWeek: number[];
  sessionMinutes: number | null;
  equipment: string[];
  fitsIf: string | null;
  /** False only in the admin's view of a draft. */
  published: boolean;
}

export interface RecommendationView {
  program: ProgramSummaryView;
  /** Why the first one fits best; null for the others. */
  reason: RecommendReason | null;
}

export interface SessionSlotView extends Pick<
  SessionSlot,
  'id' | 'position' | 'role' | 'groupId' | 'rules' | 'modifiers'
> {
  exercise: ExerciseView;
  alternatives: ExerciseView[];
}

export interface ProgramSessionView {
  id: Id;
  key: string;
  position: number;
  name: string;
  exercises: SessionSlotView[];
}

export interface ProgramDetailView extends ProgramSummaryView {
  sessions: ProgramSessionView[];
  /** How the 1RM changes, per variant. */
  progression: ProgramProgression;
  /** The wave of the first variant (a user picks the variant when starting). */
  cycle: CycleWeek[];
}

export function toExerciseView(e: Exercise, locale: Locale): ExerciseView {
  const t = pickTranslation(e.translations, locale);
  return {
    id: e.id,
    slug: e.slug,
    name: t?.name ?? e.slug,
    technique: t?.technique ?? null,
    equipment: e.equipment,
    primaryMuscles: e.primaryMuscles,
    secondaryMuscles: e.secondaryMuscles,
    movements: e.movements,
    bodyweightLoaded: e.bodyweightLoaded,
    repTolerance: e.repTolerance,
    mechanic: e.mechanic,
  };
}

export function toSummaryView(
  p: ProgramHeader,
  locale: Locale,
  sessionsPerWeek: number,
): ProgramSummaryView {
  const t = pickTranslation(p.translations, locale);
  return {
    id: p.id,
    slug: p.slug,
    tier: p.tier,
    sport: p.sport,
    name: t?.name ?? p.slug,
    description: t?.description ?? null,
    variants: p.variants,
    weeksPerBlock: p.weeksPerBlock,
    blocks: p.blocks,
    sessionsPerWeek,
    goal: p.goal,
    level: p.level,
    daysPerWeek: p.daysPerWeek,
    sessionMinutes: p.sessionMinutes,
    equipment: p.equipment,
    fitsIf: t?.fitsIf ?? null,
    published: p.published,
  };
}

/** Every exercise a programme refers to, alternatives included. */
export const exerciseIdsOf = (p: Program): Id[] =>
  p.sessions.flatMap((s) => s.exercises.flatMap((e) => [e.exerciseId, ...e.alternativeIds]));

export function toDetailView(
  p: Program,
  exercises: ReadonlyMap<Id, ExerciseView>,
  locale: Locale,
): ProgramDetailView {
  const sessions: ProgramSessionView[] = p.sessions.map((s) => ({
    id: s.id,
    key: s.key,
    position: s.position,
    name: pickTranslation(s.translations, locale)?.name ?? s.key,
    exercises: s.exercises.map((e) => ({
      id: e.id,
      position: e.position,
      role: e.role,
      exercise: exercises.get(e.exerciseId)!,
      // A missing alternative (deleted exercise) is dropped; a missing main one is not expected.
      alternatives: e.alternativeIds.map((id) => exercises.get(id)!).filter(Boolean),
      groupId: e.groupId,
      rules: e.rules,
      modifiers: e.modifiers ?? null,
    })),
  }));
  const cycle = p.variants[0] ? programCycle(p, p.variants[0]) : [];
  return {
    ...toSummaryView(p, locale, sessions.length),
    sessions,
    progression: p.progression,
    cycle,
  };
}
