import type { HistoryWorkout, PlannedSlotRef, Readiness } from '@athletic/core';
import type { Id } from '../../../shared/kernel/index.js';
import type { BlockWorkout, CycleReview, NewCycleReview } from './cycle-review.js';
import type { ResultOutcome } from './one-rep-max.js';
import type { SlotLoad } from './slot-load.js';
import type { NewUserProgram, UserProgram } from './user-program.js';
import type { ExerciseResult, PersonalRecord, SetKind, WorkoutLog } from './workout-log.js';

export interface UserProgramRepository {
  /** The most recently started active programme. */
  findActive(userId: Id): Promise<UserProgram | null>;
  findOwned(userId: Id, id: Id): Promise<UserProgram | null>;
  /** findOwned with the row locked until the transaction ends (SELECT … FOR UPDATE). */
  lockOwned(userId: Id, id: Id): Promise<UserProgram | null>;
  listActive(userId: Id): Promise<UserProgram[]>;
  create(program: NewUserProgram): Promise<UserProgram>;
  /**
   * The row that runs «мои тренировки» on their own (status library, task 037): their slot
   * weights live under it. Made on first use.
   */
  libraryOf(userId: Id, programId: Id, startedOn: string): Promise<UserProgram>;
  /** Persists position, the week's start and status. */
  save(program: UserProgram): Promise<void>;
}

/** Sessions of a week the athlete moved on from without doing them (task 015). */
export interface SessionSkipRepository {
  forWeek(userProgramId: Id, block: number, week: number): Promise<Id[]>;
  /** Adds the skips; one already there is left as it is. */
  add(userProgramId: Id, block: number, week: number, sessionIds: readonly Id[]): Promise<void>;
}

export interface OneRepMaxRecord {
  exerciseId: Id;
  value: number;
  updatedAt: Date;
}

export interface OneRepMaxRepository {
  list(userId: Id): Promise<OneRepMaxRecord[]>;
  forExercises(userId: Id, exerciseIds: readonly Id[]): Promise<Map<Id, number>>;
  /** Stores the current value and adds a history point (task 003). */
  upsert(userId: Id, exerciseId: Id, value: number, origin: OneRepMaxOrigin): Promise<void>;
  /** History points a workout made (source workout), task 018. */
  pointsOfWorkout(userId: Id, workoutId: Id): Promise<OneRepMaxPointRow[]>;
  /** The last two history points of an exercise, newest first. */
  lastPoints(userId: Id, exerciseId: Id): Promise<OneRepMaxPointRow[]>;
  updatePoint(pointId: Id, value: number): Promise<void>;
  deletePoint(pointId: Id): Promise<void>;
  /** The current value as it is (no history point); null removes it. */
  setCurrent(userId: Id, exerciseId: Id, value: number | null): Promise<void>;
}

export interface OneRepMaxPointRow {
  id: Id;
  exerciseId: Id;
  value: number;
}

/** Why a 1RM changed: set when a programme starts, typed in by hand, or after a session. */
export type OneRepMaxOrigin =
  | { source: 'initial' }
  | { source: 'manual' }
  | { source: 'workout'; workoutId: Id }
  | { source: 'review'; reviewId: Id };

export interface BodyMetricRepository {
  add(userId: Id, weightKg: number, measuredOn: string): Promise<void>;
  /** Latest body weight, kg. */
  latest(userId: Id): Promise<number | null>;
  /** The last weight measured on or before a local date (the nutrition targets, task 039). */
  latestOn(userId: Id, date: string): Promise<{ weightKg: number; measuredOn: string } | null>;
}

/** "В прошлый раз": the sets of the last workout (any kind) with an exercise (task 016). */
export interface LastTime {
  performedOn: string;
  sets: { load: number; reps: number; restSeconds: number | null }[];
}

export interface WorkoutRepository {
  /**
   * Serialises the user's workouts until the transaction ends (a free workout has no programme
   * row to lock): the same clientId twice at once is recorded once.
   */
  lockForUser(userId: Id): Promise<void>;
  /** The workout with its sets and per-exercise results; returns the workout id. */
  add(userId: Id, log: WorkoutLog): Promise<Id>;
  /** Per exercise, the sets of the last workout that has it. */
  lastSets(userId: Id, exerciseIds: readonly Id[]): Promise<Map<Id, LastTime>>;
  /** A workout already recorded under this idempotency key, with its stored results. */
  findByClientId(userId: Id, clientId: Id): Promise<RecordedWorkout | null>;
  /**
   * The best 1RM estimate of each exercise in the athlete's working sets (task 048, W8): of every
   * workout, or of those before `before` (a correction compares with what came earlier only).
   */
  bestOneRepMaxes(
    userId: Id,
    exerciseIds: readonly Id[],
    before?: { workoutId: Id; performedOn: string; createdAt: Date },
  ): Promise<Map<Id, number>>;
  /**
   * The working sets of these exercises in the user's workouts from `from` on (that one too, if
   * still there), workout by workout in the order done: the records are restated over them (058).
   */
  workingSetsFrom(
    userId: Id,
    exerciseIds: readonly Id[],
    from: { performedOn: string; createdAt: Date },
  ): Promise<{ workoutId: Id; sets: { exerciseId: Id; totalLoad: number; reps: number }[] }[]>;
  /** The records of a workout for these exercises, in place of those it had for them. */
  setRecords(
    workoutId: Id,
    exerciseIds: readonly Id[],
    records: readonly PersonalRecord[],
  ): Promise<void>;
  /** The workouts of one block of a programme, with their sets (for the wave review). */
  forBlock(userProgramId: Id, block: number): Promise<BlockWorkout[]>;
  /** One of the user's workouts with its sets, in the order done; null when there is none. */
  findLogged(userId: Id, workoutId: Id): Promise<LoggedWorkout | null>;
  /** The first and last local dates of a programme's workouts in a block; null without any. */
  datesOfBlock(userProgramId: Id, block: number): Promise<{ first: string; last: string } | null>;
  /** The first local date of a programme's workouts in a week; null without any. */
  firstOfWeek(userProgramId: Id, block: number, week: number): Promise<string | null>;
  updateSets(
    sets: readonly { id: Id; load: number; totalLoad: number; reps: number }[],
  ): Promise<void>;
  updateNotes(workoutId: Id, notes: string | null): Promise<void>;
  updateResult(
    workoutId: Id,
    position: number,
    result: Pick<
      ExerciseResult,
      'outcome' | 'missedReps' | 'oneRepMaxBefore' | 'oneRepMaxAfter' | 'nextLoad' | 'suggestion'
    >,
  ): Promise<void>;
  /** The workout, its sets and results. */
  delete(workoutId: Id): Promise<void>;
  /** Sessions logged in one week of a programme. */
  sessionsDone(userProgramId: Id, block: number, week: number): Promise<Id[]>;
}

/** A workout as stored, its exercises in the order done (tasks 017, 018). */
export interface LoggedWorkout {
  id: Id;
  kind: 'program' | 'free';
  userProgramId: Id | null;
  sessionId: Id | null;
  block: number | null;
  week: number | null;
  performedOn: string;
  readiness: Readiness;
  notes: string | null;
  bodyweightKg: number | null;
  createdAt: Date;
  /** Per slot done, by place in the workout. */
  results: (Omit<ExerciseResult, 'exerciseId'> & { exerciseId: Id })[];
  /** The plan it was logged against; null for free workouts and those logged before task 017. */
  plannedSlots: PlannedSlotRef[] | null;
  exercises: {
    position: number;
    /** The slot: a template slot (sessionExerciseId) or an own one (addedSlotId); null = added. */
    slotId: Id | null;
    exerciseId: Id;
    sets: {
      id: Id;
      setIndex: number;
      load: number;
      totalLoad: number;
      reps: number;
      restSeconds: number | null;
      plannedLoad: number | null;
      plannedRepsMin: number | null;
      kind: SetKind;
    }[];
  }[];
}

/** Wave reviews of a user programme (task 010). */
export interface CycleReviewRepository {
  /** Not decided yet. */
  pending(userProgramId: Id): Promise<CycleReview[]>;
  /** Decided (by the athlete or auto), oldest block first. */
  decided(userProgramId: Id): Promise<CycleReview[]>;
  insert(reviews: readonly NewCycleReview[]): Promise<void>;
  decide(
    id: Id,
    decision: { chosen: number; by: 'user' | 'auto'; oneRepMaxAfter: number | null },
  ): Promise<void>;
  /** Closes what is still open as keep (auto); returns how many. */
  closePending(userProgramId: Id): Promise<number>;
}

/** Working weights of double / linear slots (task 032). */
export interface SlotLoadRepository {
  /** Every slot of the programme that has a weight, by slot id. */
  forProgram(userProgramId: Id): Promise<Map<Id, SlotLoad>>;
  find(userProgramId: Id, slotId: Id): Promise<SlotLoad | null>;
  /** Inserts or replaces the slot's row. */
  save(userProgramId: Id, load: SlotLoad): Promise<void>;
  delete(userProgramId: Id, slotId: Id): Promise<void>;
  /**
   * The programme whose slot weights this workout last moved: for a free workout started from
   * «моя тренировка», the library row (046). null when it moved none, or they moved since.
   */
  programOfWorkout(workoutId: Id): Promise<Id | null>;
}

export interface RecordedWorkout {
  workoutId: Id;
  kind: 'program' | 'free';
  sessionId: Id | null;
  /** In the order they were logged. */
  results: ExerciseResult[];
  /** What the answer of the first time said (task 048). */
  durationMinutes: number | null;
  tonnage: number;
  records: PersonalRecord[];
}

export interface TrainingRepositories {
  userPrograms: UserProgramRepository;
  oneRepMaxes: OneRepMaxRepository;
  bodyMetrics: BodyMetricRepository;
  workouts: WorkoutRepository;
  reviews: CycleReviewRepository;
  skips: SessionSkipRepository;
  slotLoads: SlotLoadRepository;
}

/** Repositories on the plain connection, plus the same set bound to one transaction. */
export interface TrainingUnitOfWork extends TrainingRepositories {
  transaction<T>(work: (repos: TrainingRepositories) => Promise<T>): Promise<T>;
}

export const TRAINING_UNIT_OF_WORK = Symbol('TrainingUnitOfWork');

// ---------------------------------------------------------------------------
// Read side: the user's history for the progress screen (task 003)
// ---------------------------------------------------------------------------

export interface OneRepMaxPoint {
  value: number;
  source: OneRepMaxOrigin['source'];
  /** The workout's date for points from a session, otherwise the day it was set. */
  date: string;
  workout: {
    userProgramId: Id | null;
    readiness: Readiness;
    block: number | null;
    week: number | null;
    outcome: ResultOutcome | null;
  } | null;
  /** For source = review: what the athlete chose and what was recommended, kg. */
  review: { chosen: number; recommended: number } | null;
}

export interface BodyMetricPoint {
  measuredOn: string;
  weightKg: number;
}

export interface WorkoutHistoryEntry {
  id: Id;
  /** skip: a session of a week the athlete moved on from (no sets, task 019). */
  kind: 'program' | 'free' | 'skip';
  performedOn: string;
  createdAt: Date;
  userProgramId: Id | null;
  sessionId: Id | null;
  /** Null for a skip. */
  readiness: Readiness | null;
  block: number | null;
  week: number | null;
  notes: string | null;
  /** Task 048: how long it took (null when not known) and kg lifted in the working sets. */
  durationMinutes: number | null;
  tonnage: number;
  /** In the order they were done. */
  exercises: {
    exerciseId: Id;
    sets: {
      id: Id;
      load: number;
      totalLoad: number;
      reps: number;
      restSeconds: number | null;
      kind: SetKind;
    }[];
    /** Null for workouts logged before results were stored. */
    result: {
      outcome: ResultOutcome;
      missedReps: number;
      oneRepMaxBefore: number | null;
      oneRepMaxAfter: number | null;
    } | null;
    /** A record of the workout (task 058): on the first place of its exercise. */
    isPr: boolean;
  }[];
}

/** Keyset position in the workout feed (newest first). */
export interface WorkoutCursor {
  performedOn: string;
  createdAt: Date;
  id: Id;
}

export interface ProgressReader {
  /** Oldest first. */
  oneRepMaxHistory(userId: Id, exerciseId: Id): Promise<OneRepMaxPoint[]>;
  /**
   * Exercises with at least one history point: how many points each has and in how many workouts
   * since the date it was done (task 066: the most frequent one opens «Прогресс»).
   */
  historyExercises(
    userId: Id,
    since: string,
  ): Promise<{ exerciseId: Id; points: number; recent: number }[]>;
  /** One value per day (the last one entered), oldest first. */
  bodyMetrics(userId: Id, range: { from?: string; to?: string }): Promise<BodyMetricPoint[]>;
  /** Newest first, strictly after the cursor. */
  workouts(userId: Id, after: WorkoutCursor | null, limit: number): Promise<WorkoutHistoryEntry[]>;
  /** One workout as a line of the feed; null when the user has none with that id. */
  workout(userId: Id, workoutId: Id): Promise<WorkoutHistoryEntry | null>;
  /** Every workout of any kind with this exercise, its sets in order (task 025). */
  exerciseWorkouts(userId: Id, exerciseId: Id): Promise<HistoryWorkout[]>;
  /** Workouts of any kind between two local dates (inclusive) and kg lifted in their working sets. */
  workoutTotals(
    userId: Id,
    from: string,
    to: string,
  ): Promise<{ workouts: number; tonnage: number }>;
  /** The local dates with at least one workout, oldest first (task 048). */
  workoutDates(userId: Id, from: string, to: string): Promise<string[]>;
}

export const PROGRESS_READER = Symbol('ProgressReader');
