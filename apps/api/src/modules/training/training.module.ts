import { Module } from '@nestjs/common';
import { CatalogModule } from '../catalog/index.js';
import { AddBodyMetric } from './application/add-body-metric.use-case.js';
import { GetActiveProgram } from './application/get-active-program.use-case.js';
import { GetTodayPlan } from './application/get-today-plan.use-case.js';
import { GetUserProgram } from './application/get-user-program.use-case.js';
import { ListOneRepMaxes } from './application/list-one-rep-maxes.use-case.js';
import { LogWorkout } from './application/log-workout.use-case.js';
import { SessionPlanner } from './application/session-planner.js';
import { SetOneRepMaxes } from './application/set-one-rep-maxes.use-case.js';
import { StartProgram } from './application/start-program.use-case.js';
import { TRAINING_UNIT_OF_WORK } from './domain/repositories.js';
import { catalogReaderProvider } from './infrastructure/catalog-reader.binding.js';
import { DrizzleTrainingUnitOfWork } from './infrastructure/drizzle-training.repositories.js';
import { TrainingController } from './interface/http/training.controller.js';

/** The user's programme, today's plan, workouts, 1RMs and body weight. */
@Module({
  imports: [CatalogModule],
  controllers: [TrainingController],
  providers: [
    { provide: TRAINING_UNIT_OF_WORK, useClass: DrizzleTrainingUnitOfWork },
    catalogReaderProvider,
    SessionPlanner,
    AddBodyMetric,
    ListOneRepMaxes,
    SetOneRepMaxes,
    StartProgram,
    GetActiveProgram,
    GetUserProgram,
    GetTodayPlan,
    LogWorkout,
  ],
})
export class TrainingModule {}
