import type { OneRepMaxRecord } from '../../domain/repositories.js';
import type { AdvanceWeekView } from '../../application/advance-week.use-case.js';
import type { TodayView, UserProgramView, WorkoutResultView } from '../../application/views.js';
import type {
  AdvanceWeekResultDto,
  OneRepMaxDto,
  TodayDto,
  UserProgramDto,
  WeekDto,
  WorkoutResultDto,
} from './training.dto.js';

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
    overridesCount: userProgram.editedSlots(template).length,
  };
}

export function toWeekDto({ userProgram, template, week }: TodayView): WeekDto {
  const names = new Map(template.sessions.map((s) => [s.id, s.name]));
  return {
    ...userProgram.position,
    items: week.items.map((i) => ({ ...i, name: names.get(i.sessionId) ?? '' })),
    next: week.next,
    stalled: week.stalled,
    startedOn: userProgram.weekStartedOn,
    days: week.days,
  };
}

export function toTodayDto(view: TodayView): TodayDto {
  const { plan } = view;
  return {
    userProgram: toUserProgramDto(view),
    week: toWeekDto(view),
    sessionId: plan.session.id,
    sessionKey: plan.session.key,
    sessionName: plan.session.name,
    deloadWeek: plan.deloadWeek,
    bodyweightKg: plan.bodyweight,
    // PlannedSlot has the PlannedExerciseDto shape and field order.
    exercises: [...plan.exercises],
    durationMinutes: plan.durationMinutes,
    cycle: [...view.cycle],
    hasPendingReview: view.hasPendingReview,
  };
}

export const toWorkoutResultDto = ({
  workoutId,
  results,
  userProgram,
  template,
  durationMinutes,
  tonnage,
  records,
}: WorkoutResultView): WorkoutResultDto => ({
  workoutId,
  durationMinutes,
  tonnage,
  records: [...records],
  results: [...results],
  userProgram: userProgram && template ? toUserProgramDto({ userProgram, template }) : null,
});

export const toAdvanceWeekResultDto = (view: AdvanceWeekView): AdvanceWeekResultDto => ({
  userProgram: toUserProgramDto(view),
  skipped: view.skipped,
});

export const toOneRepMaxDto = (r: OneRepMaxRecord): OneRepMaxDto => ({
  exerciseId: r.exerciseId,
  value: r.value,
  updatedAt: r.updatedAt.toISOString(),
});
