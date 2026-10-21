import { validateOverrides, type Locale, type WorkoutChange } from '@athletic/core';
import { Inject, Injectable } from '@nestjs/common';
import type { Id } from '../../../shared/kernel/index.js';
import {
  CATALOG_READER,
  type CatalogReader,
  type ExerciseInfo,
  type ProgramTemplate,
} from '../domain/catalog-reader.port.js';
import {
  InvalidOverridesError,
  UserProgramNotFoundError,
  WorkoutNotFoundError,
} from '../domain/errors.js';
import { exercisesById, workoutChanges } from '../domain/program-version.js';
import {
  TRAINING_UNIT_OF_WORK,
  type TrainingRepositories,
  type TrainingUnitOfWork,
} from '../domain/repositories.js';
import type { UserProgram } from '../domain/user-program.js';
import { SessionPlanner } from './session-planner.js';

export interface NamedExercise {
  id: Id;
  name: string;
}

/** One change of a workout, named for "Запомнить в программе?" (task 017). */
export interface WorkoutChangeView {
  /** What POST /me/program/overrides takes to remember it. */
  index: number;
  kind: WorkoutChange['kind'];
  /** The slot (template or own); for an added exercise, the own slot it would become. */
  slotId: Id | null;
  /** replace: the new one; hide: the one left out; sets: the slot's; add: the added one. */
  exercise: NamedExercise | null;
  /** replace: the one it was before. */
  previous: NamedExercise | null;
  /** sets / add: the sets from now on. */
  sets: number | null;
  /** sets: the sets the plan had. */
  previousSets: number | null;
  /** reorder: the exercises in the new order. */
  order: NamedExercise[] | null;
}

/** One edit of the athlete's version: a template slot as it is now, or an own slot. */
export interface OverrideItemView {
  slotId: Id;
  source: 'template' | 'added';
  sessionId: Id;
  sessionName: string;
  /** The exercise done in the slot now. */
  exercise: NamedExercise;
  /** The author's exercise of the slot (template only). */
  authorExercise: NamedExercise | null;
  /** Sets from now on, when changed (template) or the own slot's sets. */
  sets: number | null;
  /** The author's sets in the running variant (template only). */
  authorSets: number | null;
  hidden: boolean;
  /** Another place in the session than the author's. */
  moved: boolean;
}

const named = (exercises: ReadonlyMap<Id, ExerciseInfo>, id: Id): NamedExercise => ({
  id,
  name: exercises.get(id)?.name ?? '',
});

/** Everything the athlete changed in the programme, as it applies now (P2). */
async function overrideItems(
  catalog: CatalogReader,
  userProgram: UserProgram,
  template: ProgramTemplate,
  locale: Locale,
): Promise<OverrideItemView[]> {
  const o = userProgram.overrides;
  const edited = new Set(userProgram.editedSlots(template));
  const ids = [
    ...template.sessions.flatMap((s) => s.exercises.map((e) => e.exerciseId)),
    ...Object.values(o.slots).flatMap((e) => (e.exerciseId ? [e.exerciseId] : [])),
    ...o.added.map((a) => a.exerciseId),
  ];
  const exercises = await catalog.exercisesByIds([...new Set(ids)], locale);
  const items: OverrideItemView[] = [];
  for (const session of template.sessions) {
    for (const slot of session.exercises) {
      const edit = o.slots[slot.id];
      if (!edit || !edited.has(slot.id)) continue;
      items.push({
        slotId: slot.id,
        source: 'template',
        sessionId: session.id,
        sessionName: session.name,
        exercise: named(exercises, edit.exerciseId ?? slot.exerciseId),
        authorExercise: named(exercises, slot.exerciseId),
        sets: edit.sets ?? null,
        authorSets: slot.rules[userProgram.variant]?.sets ?? null,
        hidden: edit.hidden === true,
        moved: edit.position !== undefined,
      });
    }
    for (const added of o.added.filter((a) => a.sessionId === session.id)) {
      items.push({
        slotId: added.id,
        source: 'added',
        sessionId: session.id,
        sessionName: session.name,
        exercise: named(exercises, added.exerciseId),
        authorExercise: null,
        sets: added.sets,
        authorSets: null,
        hidden: false,
        moved: false,
      });
    }
  }
  return items;
}

/** The running programme, its row locked until the transaction ends. */
async function lockActive(repos: TrainingRepositories, userId: Id): Promise<UserProgram> {
  const active = await repos.userPrograms.findActive(userId);
  const userProgram = active && (await repos.userPrograms.lockOwned(userId, active.id));
  if (!userProgram?.isActive) throw new UserProgramNotFoundError();
  return userProgram;
}

/** The changes of a logged workout against its plan, named (GET /me/workouts/:id/changes). */
@Injectable()
export class GetWorkoutChanges {
  constructor(
    @Inject(TRAINING_UNIT_OF_WORK) private readonly uow: TrainingUnitOfWork,
    @Inject(CATALOG_READER) private readonly catalog: CatalogReader,
  ) {}

  async execute(userId: Id, workoutId: Id, locale: Locale): Promise<WorkoutChangeView[]> {
    const workout = await this.uow.workouts.findLogged(userId, workoutId);
    if (!workout) throw new WorkoutNotFoundError();
    const changes = workoutChanges(workout);
    const done = exercisesById(workout);
    const planned = new Map((workout.plannedSlots ?? []).map((s) => [s.id, s]));
    const exercises = await this.catalog.exercisesByIds(
      [...done.values(), ...[...planned.values()].map((s) => s.exerciseId)],
      locale,
    );
    const name = (id: Id | undefined) => (id ? named(exercises, id) : null);
    return changes.map((c, index): WorkoutChangeView => {
      const base = {
        index,
        kind: c.kind,
        slotId: null,
        exercise: null,
        previous: null,
        sets: null,
        previousSets: null,
        order: null,
      };
      switch (c.kind) {
        case 'replace':
          return {
            ...base,
            slotId: c.slotId,
            exercise: name(c.exerciseId),
            previous: name(planned.get(c.slotId)?.exerciseId),
          };
        case 'hide':
          return { ...base, slotId: c.slotId, exercise: name(planned.get(c.slotId)?.exerciseId) };
        case 'sets':
          return {
            ...base,
            slotId: c.slotId,
            exercise: name(done.get(c.slotId)),
            sets: c.sets,
            previousSets: planned.get(c.slotId)?.sets ?? null,
          };
        case 'add':
          return { ...base, slotId: c.id, exercise: name(c.exerciseId), sets: c.sets };
        case 'reorder':
          return { ...base, order: c.order.map((id) => name(done.get(id)) ?? { id, name: '' }) };
      }
    });
  }
}

/**
 * "Запомнить": the chosen changes of a workout of the running programme go into the athlete's
 * version (core mergeOverrides); they apply from the next session (P3). The same request again
 * gives the same version: the changes come from the plan kept with the workout.
 */
@Injectable()
export class RememberChanges {
  constructor(
    @Inject(TRAINING_UNIT_OF_WORK) private readonly uow: TrainingUnitOfWork,
    @Inject(CATALOG_READER) private readonly catalog: CatalogReader,
    private readonly planner: SessionPlanner,
  ) {}

  async execute(
    userId: Id,
    input: { workoutId: Id; changes: number[] },
    locale: Locale,
  ): Promise<OverrideItemView[]> {
    return this.uow.transaction(async (repos) => {
      const userProgram = await lockActive(repos, userId);
      const workout = await repos.workouts.findLogged(userId, input.workoutId);
      if (!workout || workout.userProgramId !== userProgram.id) throw new WorkoutNotFoundError();
      const all = workoutChanges(workout);
      const picked = input.changes.map((i) => all[i]);
      if (
        picked.some((c) => c === undefined) ||
        new Set(input.changes).size < input.changes.length
      ) {
        throw new InvalidOverridesError();
      }
      const template = await this.planner.template(userProgram, locale);
      userProgram.remember(picked);
      const errors = validateOverrides(userProgram.overrides, template);
      if (errors.length > 0) throw new InvalidOverridesError(errors);
      await repos.userPrograms.save(userProgram);
      return overrideItems(this.catalog, userProgram, template, locale);
    });
  }
}

/** The athlete's edits of the running programme, named: what the author had → what it is now. */
@Injectable()
export class ListOverrides {
  constructor(
    @Inject(TRAINING_UNIT_OF_WORK) private readonly uow: TrainingUnitOfWork,
    @Inject(CATALOG_READER) private readonly catalog: CatalogReader,
    private readonly planner: SessionPlanner,
  ) {}

  async execute(userId: Id, locale: Locale): Promise<OverrideItemView[]> {
    const userProgram = await this.uow.userPrograms.findActive(userId);
    if (!userProgram) throw new UserProgramNotFoundError();
    const template = await this.planner.template(userProgram, locale);
    return overrideItems(this.catalog, userProgram, template, locale);
  }
}

/** "Вернуть как у автора": these slots (template or own), or everything without a list. */
@Injectable()
export class ResetOverrides {
  constructor(
    @Inject(TRAINING_UNIT_OF_WORK) private readonly uow: TrainingUnitOfWork,
    @Inject(CATALOG_READER) private readonly catalog: CatalogReader,
    private readonly planner: SessionPlanner,
  ) {}

  async execute(
    userId: Id,
    slotIds: Id[] | undefined,
    locale: Locale,
  ): Promise<OverrideItemView[]> {
    return this.uow.transaction(async (repos) => {
      const userProgram = await lockActive(repos, userId);
      userProgram.resetToAuthor(slotIds);
      await repos.userPrograms.save(userProgram);
      const template = await this.planner.template(userProgram, locale);
      return overrideItems(this.catalog, userProgram, template, locale);
    });
  }
}
