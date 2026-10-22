import type { Locale } from '@athletic/core';
import { Inject, Injectable } from '@nestjs/common';
import type { Id } from '../../../shared/kernel/index.js';
import {
  CATALOG_READER,
  type CatalogReader,
  type ExerciseInfo,
} from '../domain/catalog-reader.port.js';
import { WorkoutNotFoundError } from '../domain/errors.js';
import { assertLocalDate } from '../domain/local-date.js';
import {
  MY_LIBRARY,
  type MyLibrary,
  type MyProgramDraft,
  type MyWorkout,
  type MyWorkoutExercise,
} from '../domain/my-library.port.js';
import { TRAINING_UNIT_OF_WORK, type TrainingUnitOfWork } from '../domain/repositories.js';
import type { SessionPlan } from '../domain/session-plan.js';
import { Clock } from './clock.js';
import { SessionPlanner } from './session-planner.js';
import { StartProgram } from './start-program.use-case.js';
import type { UserProgramView } from './views.js';

/** «Диапазон повторений по умолчанию 8–12» (SPEC programs 5). */
const DEFAULT_RANGE = { repsMin: 8, repsMax: 12 };

export interface MyWorkoutView extends Omit<MyWorkout, 'exercises'> {
  exercises: (Omit<MyWorkout['exercises'][number], 'exerciseId'> & { exercise: ExerciseInfo })[];
}

/** «Мои тренировки» with their exercises in the athlete's language (task 037). */
@Injectable()
export class MyWorkouts {
  constructor(
    @Inject(TRAINING_UNIT_OF_WORK) private readonly uow: TrainingUnitOfWork,
    @Inject(CATALOG_READER) private readonly catalog: CatalogReader,
    @Inject(MY_LIBRARY) private readonly library: MyLibrary,
    private readonly planner: SessionPlanner,
    private readonly clock: Clock,
  ) {}

  private async view(workouts: MyWorkout[], locale: Locale): Promise<MyWorkoutView[]> {
    const ids = [...new Set(workouts.flatMap((w) => w.exercises.map((e) => e.exerciseId)))];
    const exercises = await this.catalog.exercisesByIds(ids, locale);
    return workouts.map((w) => ({
      ...w,
      // An exercise since gone from the catalogue drops out of the view.
      exercises: w.exercises.flatMap(({ exerciseId, ...e }) => {
        const exercise = exercises.get(exerciseId);
        return exercise ? [{ ...e, exercise }] : [];
      }),
    }));
  }

  async list(userId: Id, locale: Locale): Promise<MyWorkoutView[]> {
    return this.view(await this.library.list(userId), locale);
  }

  /**
   * «Сохранить как мою тренировку»: from a logged workout — its exercises in the order done,
   * as many sets as were done, the range 8–12 — or from what the editor sends.
   */
  async create(
    userId: Id,
    input: { name: string; fromWorkoutId?: Id; exercises?: MyWorkoutExercise[] },
    locale: Locale,
  ): Promise<MyWorkoutView> {
    let exercises = input.exercises ?? [];
    if (input.fromWorkoutId) {
      const workout = await this.uow.workouts.findLogged(userId, input.fromWorkoutId);
      if (!workout) throw new WorkoutNotFoundError();
      exercises = workout.exercises
        .slice()
        .sort((a, b) => a.position - b.position)
        .map((e) => ({
          id: null,
          exerciseId: e.exerciseId,
          sets: Math.max(1, e.sets.length),
          ...DEFAULT_RANGE,
        }));
    }
    const saved = await this.library.create(userId, { name: input.name, exercises });
    const [view] = await this.view([saved], locale);
    return view;
  }

  async update(
    userId: Id,
    id: Id,
    input: { name: string; exercises: MyWorkoutExercise[] },
    locale: Locale,
  ): Promise<MyWorkoutView> {
    const saved = await this.library.replace(userId, id, input);
    const [view] = await this.view([saved], locale);
    return view;
  }

  remove(userId: Id, id: Id): Promise<void> {
    return this.library.remove(userId, id);
  }

  /**
   * «Начать» a workout of one's own: a free workout with its plan — the sets and range, «в
   * прошлый раз», the weights its slots have by double progression. Logged as free with
   * `sourceSessionId`; the week of no programme moves.
   */
  async start(
    userId: Id,
    id: Id,
    locale: Locale,
  ): Promise<{ sessionId: Id; name: string; plan: SessionPlan }> {
    const { plan } = await this.planner.myWorkout(
      userId,
      id,
      locale,
      this.uow,
      this.clock.utcToday(),
    );
    return { sessionId: id, name: plan.session.name, plan };
  }
}

/** «Моя программа» (task 037): made of «мои тренировки» and started at once; changed later. */
@Injectable()
export class MyPrograms {
  constructor(
    @Inject(MY_LIBRARY) private readonly library: MyLibrary,
    private readonly start: StartProgram,
    private readonly clock: Clock,
  ) {}

  /** The running programme, if any, is left — one programme at a time (SPEC programs 8). */
  async create(
    userId: Id,
    input: MyProgramDraft & { startedOn: string },
    locale: Locale,
  ): Promise<UserProgramView> {
    // Checked before anything is written: a wrong date leaves no programme behind.
    assertLocalDate(input.startedOn, this.clock.utcToday());
    const programId = await this.library.createProgram(userId, input);
    return this.start.execute(
      userId,
      { programId, variant: 'main', startedOn: input.startedOn },
      locale,
    );
  }

  /** A running one takes the new week from its next session on: plans are made each time. */
  update(userId: Id, id: Id, input: MyProgramDraft): Promise<void> {
    return this.library.replaceProgram(userId, id, input);
  }
}
