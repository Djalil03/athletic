import type { Id } from '../../../shared/kernel/index.js';
import type { NewUserProgram, UserProgram } from './user-program.js';
import type { WorkoutLog } from './workout-log.js';

export interface UserProgramRepository {
  /** The most recently started active programme. */
  findActive(userId: Id): Promise<UserProgram | null>;
  findOwned(userId: Id, id: Id): Promise<UserProgram | null>;
  listActive(userId: Id): Promise<UserProgram[]>;
  create(program: NewUserProgram): Promise<UserProgram>;
  /** Persists position and status. */
  save(program: UserProgram): Promise<void>;
}

export interface OneRepMaxRecord {
  exerciseId: Id;
  value: number;
  updatedAt: Date;
}

export interface OneRepMaxRepository {
  list(userId: Id): Promise<OneRepMaxRecord[]>;
  forExercises(userId: Id, exerciseIds: readonly Id[]): Promise<Map<Id, number>>;
  upsert(userId: Id, exerciseId: Id, value: number): Promise<void>;
}

export interface BodyMetricRepository {
  add(userId: Id, weightKg: number, measuredOn: string): Promise<void>;
  /** Latest body weight, kg. */
  latest(userId: Id): Promise<number | null>;
}

export interface WorkoutRepository {
  /** The workout with its sets; returns the workout id. */
  add(userId: Id, log: WorkoutLog): Promise<Id>;
}

export interface TrainingRepositories {
  userPrograms: UserProgramRepository;
  oneRepMaxes: OneRepMaxRepository;
  bodyMetrics: BodyMetricRepository;
  workouts: WorkoutRepository;
}

/** Repositories on the plain connection, plus the same set bound to one transaction. */
export interface TrainingUnitOfWork extends TrainingRepositories {
  transaction<T>(work: (repos: TrainingRepositories) => Promise<T>): Promise<T>;
}

export const TRAINING_UNIT_OF_WORK = Symbol('TrainingUnitOfWork');
