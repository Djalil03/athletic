import { Module } from '@nestjs/common';
import { CatalogModule } from '../catalog/index.js';
import { IdentityModule } from '../identity/index.js';
import { AddBodyMetric } from './application/add-body-metric.use-case.js';
import { AdvanceWeek } from './application/advance-week.use-case.js';
import { BodyWeightService } from './application/body-weight.service.js';
import { Clock } from './application/clock.js';
import { DecideCycleReview, GetCycleReview } from './application/cycle-review.use-cases.js';
import { CycleReviewer } from './application/cycle-reviewer.js';
import { GetActiveProgram } from './application/get-active-program.use-case.js';
import { GetLastTime } from './application/get-last-time.use-case.js';
import { GetOneRepMaxHistory } from './application/get-one-rep-max-history.use-case.js';
import { GetTodayPlan } from './application/get-today-plan.use-case.js';
import { GetUserProgram } from './application/get-user-program.use-case.js';
import { ListBodyMetrics } from './application/list-body-metrics.use-case.js';
import {
  GetTrainingCalendar,
  GetTrainingSummary,
} from './application/training-summary.use-cases.js';
import { ListOneRepMaxes } from './application/list-one-rep-maxes.use-case.js';
import { ListProgressExercises } from './application/list-progress-exercises.use-case.js';
import { GetExerciseHistory } from './application/get-exercise-history.use-case.js';
import { GetWorkout, ListWorkouts } from './application/list-workouts.use-case.js';
import { WorkoutHistoryPresenter } from './application/workout-history.presenter.js';
import { LogWorkout } from './application/log-workout.use-case.js';
import { ProgramContexts } from './application/program-contexts.js';
import {
  GetWorkoutChanges,
  ListOverrides,
  RememberChanges,
  ResetOverrides,
} from './application/program-version.use-cases.js';
import { SessionPlanner } from './application/session-planner.js';
import { SetOneRepMaxes } from './application/set-one-rep-maxes.use-case.js';
import { StartProgram } from './application/start-program.use-case.js';
import { WeekCloser } from './application/week-closer.js';
import { DeleteWorkout, EditWorkout } from './application/workout-edit.use-cases.js';
import { PROGRESS_READER, TRAINING_UNIT_OF_WORK } from './domain/repositories.js';
import { DecideRollback } from './application/decide-rollback.use-case.js';
import { athleteSettingsProvider } from './infrastructure/athlete-settings.binding.js';
import { myLibraryProvider } from './infrastructure/my-library.binding.js';
import { MyPrograms, MyWorkouts } from './application/my-workouts.use-cases.js';
import { catalogReaderProvider } from './infrastructure/catalog-reader.binding.js';
import { DrizzleProgressReader } from './infrastructure/drizzle-progress.reader.js';
import { DrizzleTrainingUnitOfWork } from './infrastructure/drizzle-training.repositories.js';
import { ProgramRunsModule } from './infrastructure/program-runs.module.js';
import { CycleReviewController } from './interface/http/cycle-review.controller.js';
import { MyWorkoutsController } from './interface/http/my-workouts.controller.js';
import { ProgramVersionController } from './interface/http/program-version.controller.js';
import { ProgressController } from './interface/http/progress.controller.js';
import { TrainingController } from './interface/http/training.controller.js';

/** The user's programme, today's plan, workouts, 1RMs, body weight and their history. */
@Module({
  imports: [CatalogModule, IdentityModule, ProgramRunsModule],
  controllers: [
    TrainingController,
    ProgressController,
    CycleReviewController,
    ProgramVersionController,
    MyWorkoutsController,
  ],
  providers: [
    { provide: TRAINING_UNIT_OF_WORK, useClass: DrizzleTrainingUnitOfWork },
    { provide: PROGRESS_READER, useClass: DrizzleProgressReader },
    catalogReaderProvider,
    athleteSettingsProvider,
    myLibraryProvider,
    MyWorkouts,
    MyPrograms,
    DecideRollback,
    Clock,
    BodyWeightService,
    CycleReviewer,
    GetCycleReview,
    DecideCycleReview,
    SessionPlanner,
    WeekCloser,
    AdvanceWeek,
    ProgramContexts,
    GetWorkoutChanges,
    RememberChanges,
    ListOverrides,
    ResetOverrides,
    AddBodyMetric,
    ListOneRepMaxes,
    SetOneRepMaxes,
    StartProgram,
    GetActiveProgram,
    GetUserProgram,
    GetTodayPlan,
    LogWorkout,
    EditWorkout,
    DeleteWorkout,
    GetLastTime,
    GetOneRepMaxHistory,
    ListProgressExercises,
    ListBodyMetrics,
    GetTrainingSummary,
    GetTrainingCalendar,
    ListWorkouts,
    GetWorkout,
    GetExerciseHistory,
    WorkoutHistoryPresenter,
  ],
  exports: [BodyWeightService, Clock],
})
export class TrainingModule {}
