import { lowerSuggestion } from '@athletic/core';
import type { ExerciseEntry } from '@/entities/workout';
import type { PlannedExerciseDto } from '@/shared/api';

/**
 * The weight to offer for the remaining sets of a main lift, or null: after a ticked set clearly
 * short of the lower bound (core decides how short), while sets are left, on the planned
 * exercise with a prescribed weight. Derived from what is entered, so it follows every edit.
 */
export function loweringFor(planned: PlannedExerciseDto, entry: ExerciseEntry): number | null {
  const load = planned.prescribedLoad;
  if (planned.role !== 'main' || entry.exerciseId !== planned.exercise.id) return null;
  // An own slot of their version has no plan to lower from.
  if (planned.repsMin === null || planned.repsMin === undefined) return null;
  if (planned.needsOneRepMax || typeof load !== 'number' || load <= 0) return null;
  if (!entry.sets.some((s) => !s.done)) return null;
  for (const s of entry.sets) {
    if (!s.done) continue;
    const kg = lowerSuggestion({
      planned: load,
      repsMin: planned.repsMin,
      performedReps: s.reps,
      previousLoad: planned.previousLoad ?? null,
    });
    if (kg !== null) return kg;
  }
  return null;
}
