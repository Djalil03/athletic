import type { OneRepMaxRecord } from '../../domain/repositories.js';
import type { TodayView, UserProgramView, WorkoutResultView } from '../../application/views.js';
import type { OneRepMaxDto, TodayDto, UserProgramDto, WorkoutResultDto } from './training.dto.js';

export function toUserProgramDto({ userProgram, template }: UserProgramView): UserProgramDto {
  const { block, week } = userProgram.position;
  return {
    id: userProgram.id,
    programId: userProgram.programId,
    programName: template.name,
    variant: userProgram.variant,
    startedOn: userProgram.startedOn,
    status: userProgram.status,
    position: { block, week, weeksPerBlock: template.weeksPerBlock, blocks: template.blocks },
  };
}

export function toTodayDto(view: TodayView): TodayDto {
  const { plan } = view;
  return {
    userProgram: toUserProgramDto(view),
    sessionId: plan.session.id,
    sessionKey: plan.session.key,
    sessionName: plan.session.name,
    deloadWeek: plan.deloadWeek,
    bodyweightKg: plan.bodyweight,
    // PlannedSlot has the PlannedExerciseDto shape and field order.
    exercises: [...plan.exercises],
    cycle: [...view.cycle],
    hasPendingReview: view.hasPendingReview,
  };
}

export const toWorkoutResultDto = (view: WorkoutResultView): WorkoutResultDto => ({
  workoutId: view.workoutId,
  results: [...view.results],
  userProgram: toUserProgramDto(view),
});

export const toOneRepMaxDto = (r: OneRepMaxRecord): OneRepMaxDto => ({
  exerciseId: r.exerciseId,
  value: r.value,
  updatedAt: r.updatedAt.toISOString(),
});
