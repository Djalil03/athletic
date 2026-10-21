// Plain objects for domain unit tests: no database, no Nest.
import type { ProgressionRule } from '@athletic/core';
import type { ExerciseInfo, ProgramTemplate, TemplateSlot } from './catalog-reader.port.js';
import { SessionPlan } from './session-plan.js';
import { UserProgram, type UserProgramState } from './user-program.js';

export const exercise = (id: string, extra: Partial<ExerciseInfo> = {}): ExerciseInfo => ({
  id,
  slug: id,
  name: id,
  technique: null,
  equipment: [],
  primaryMuscles: [],
  secondaryMuscles: [],
  movements: [],
  bodyweightLoaded: false,
  repTolerance: 1,
  ...extra,
});

export const PULL_UP = exercise('pull-up', { bodyweightLoaded: true, repTolerance: 0.9 });
export const DIP = exercise('dip', { bodyweightLoaded: true, repTolerance: 0.95 });
export const LEG_PRESS = exercise('leg-press');
export const SQUAT = exercise('squat');

const straight: ProgressionRule = { type: 'straight', sets: 3, reps: 5 };

const slot = (id: string, exerciseId: string, alternativeIds: string[] = []): TemplateSlot => ({
  id,
  role: 'main',
  exerciseId,
  alternativeIds,
  groupId: null,
  rules: { strength: straight },
  modifiers: null,
});

/** Two sessions a week, two weeks a block, two blocks. */
export const TEMPLATE: ProgramTemplate = {
  id: 'program',
  slug: 'test',
  name: 'Test',
  ownerId: null,
  variants: ['strength'],
  weeksPerBlock: 2,
  blocks: 2,
  sessions: [
    { id: 'session-a', key: 'A', name: 'A', exercises: [slot('a1', 'pull-up'), slot('a2', 'dip')] },
    { id: 'session-b', key: 'B', name: 'B', exercises: [slot('b1', 'leg-press', ['squat'])] },
  ],
};

export const userProgram = (state: Partial<UserProgramState> = {}): UserProgram =>
  UserProgram.restore({
    id: 'up',
    userId: 'user',
    programId: 'program',
    variant: 'strength',
    startedOn: '2026-10-01',
    block: 0,
    week: 0,
    nextSessionPosition: 0,
    choices: {},
    status: 'active',
    ...state,
  });

export function planFor(
  up: UserProgram,
  oneRepMaxes: Record<string, number>,
  bodyweight: number | null,
): SessionPlan {
  return SessionPlan.build({
    userProgram: up,
    session: up.currentSession(TEMPLATE),
    exercises: new Map([PULL_UP, DIP, LEG_PRESS, SQUAT].map((e) => [e.id, e])),
    oneRepMaxes: new Map(Object.entries(oneRepMaxes)),
    bodyweight,
  });
}
