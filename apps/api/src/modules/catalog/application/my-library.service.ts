import { Inject, Injectable } from '@nestjs/common';
import type { Id } from '../../../shared/kernel/index.js';
import {
  InvalidProgramError,
  InvalidSessionError,
  MyWorkoutNotFoundError,
  ProgramNotFoundError,
  SessionInProgramError,
} from '../domain/errors.js';
import {
  validateMyProgram,
  validateMyWorkout,
  type MyProgramDraft,
  type MyWorkout,
  type MyWorkoutDraft,
} from '../domain/my-workout.js';
import {
  EXERCISE_REPOSITORY,
  MY_LIBRARY_REPOSITORY,
  type ExerciseRepository,
  type MyLibraryRepository,
} from '../domain/ports.js';

/**
 * «Мои тренировки» and «моя программа» (task 037): drafts checked, then written as templates of
 * the athlete's. Training runs them through its MyLibrary port; this is its implementation.
 */
@Injectable()
export class MyLibraryService {
  constructor(
    @Inject(MY_LIBRARY_REPOSITORY) private readonly library: MyLibraryRepository,
    @Inject(EXERCISE_REPOSITORY) private readonly exercises: ExerciseRepository,
  ) {}

  containerOf(userId: Id): Promise<Id> {
    return this.library.container(userId);
  }

  list(userId: Id): Promise<MyWorkout[]> {
    return this.library.list(userId);
  }

  async get(userId: Id, id: Id): Promise<MyWorkout> {
    const found = await this.library.get(userId, id);
    if (!found) throw new MyWorkoutNotFoundError();
    return found;
  }

  private async check(draft: MyWorkoutDraft, current: MyWorkout | null): Promise<void> {
    const errors = validateMyWorkout(draft, {
      exerciseIds: await this.exercises.existing(draft.exercises.map((e) => e.exerciseId)),
      slotIds: new Set(current?.exercises.map((e) => e.id)),
    });
    if (errors.length) throw new InvalidSessionError(errors);
  }

  async create(userId: Id, draft: MyWorkoutDraft): Promise<MyWorkout> {
    await this.check(draft, null);
    return this.get(userId, await this.library.create(userId, draft));
  }

  async replace(userId: Id, id: Id, draft: MyWorkoutDraft): Promise<MyWorkout> {
    const current = await this.get(userId, id);
    await this.check(draft, current);
    await this.library.replace(id, draft);
    return this.get(userId, id);
  }

  /** Refused while an own programme has it (SPEC programs 8): take it out there first. */
  async remove(userId: Id, id: Id): Promise<void> {
    const current = await this.get(userId, id);
    if (current.inPrograms > 0) throw new SessionInProgramError();
    await this.library.remove(id);
  }

  private async checkProgram(userId: Id, draft: MyProgramDraft): Promise<void> {
    const own = new Set((await this.library.list(userId)).map((w) => w.id));
    const errors = validateMyProgram(draft, own);
    if (errors.length) throw new InvalidProgramError(errors);
  }

  async createProgram(userId: Id, draft: MyProgramDraft): Promise<Id> {
    await this.checkProgram(userId, draft);
    return this.library.createProgram(userId, draft);
  }

  /** A running programme takes the new week from its next session on. */
  async replaceProgram(userId: Id, programId: Id, draft: MyProgramDraft): Promise<void> {
    if (!(await this.library.ownProgram(userId, programId))) throw new ProgramNotFoundError();
    await this.checkProgram(userId, draft);
    await this.library.replaceProgram(programId, draft);
  }
}
