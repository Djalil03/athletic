import { diffWorkout, type WorkoutChange } from '@athletic/core';
import type { Id } from '../../../shared/kernel/index.js';
import type { LoggedWorkout } from './repositories.js';

/**
 * The id an exercise added in a workout gets as an own slot of the athlete's version: the same
 * for the same workout and place, so the list shown and the changes remembered match (task 017).
 */
export const addedSlotIdFor = (workoutId: Id, position: number): Id => `${workoutId}:${position}`;

/**
 * What a workout changed against the plan it was logged with (core diffWorkout): the list
 * "Запомнить в программе?" offers. Free workouts, and workouts logged before the plan was kept
 * with them, have none.
 */
export function workoutChanges(workout: LoggedWorkout): WorkoutChange[] {
  if (workout.kind !== 'program' || !workout.sessionId || !workout.plannedSlots) return [];
  return diffWorkout(
    { id: workout.sessionId, slots: workout.plannedSlots },
    workout.exercises.map((e) => ({
      slotId: e.slotId,
      exerciseId: e.exerciseId,
      sets: e.sets.length,
    })),
    (index) => addedSlotIdFor(workout.id, workout.exercises[index].position),
  );
}

/** Which exercise each id of the workout's changes stands for (slots as done, added ones). */
export function exercisesById(workout: LoggedWorkout): Map<Id, Id> {
  return new Map(
    workout.exercises.map((e) => [
      e.slotId ?? addedSlotIdFor(workout.id, e.position),
      e.exerciseId,
    ]),
  );
}
