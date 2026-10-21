import type { ExerciseDto, ProgramDetailDto } from '@/shared/api';

/** Lifts whose weights come from the periodised rules — the ones worth a 1RM up front. */
export function periodisedLifts(program: ProgramDetailDto, variant: string): ExerciseDto[] {
  const seen = new Map<string, ExerciseDto>();
  for (const s of program.sessions) {
    for (const e of s.exercises) {
      const rule = (e.rules[variant] ?? Object.values(e.rules)[0]) as { type?: string } | undefined;
      if (e.role === 'main' && (rule?.type === 'repWave' || rule?.type === 'blockStep'))
        seen.set(e.exercise.id, e.exercise);
    }
  }
  return [...seen.values()];
}
