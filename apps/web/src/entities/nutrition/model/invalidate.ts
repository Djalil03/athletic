import type { QueryClient } from '@tanstack/react-query';

/**
 * After any change to the diary: every day (a copy or a move touches more than one), the history
 * and the meals. The query keys are the paths (orval).
 */
export const invalidateDiary = (qc: QueryClient) =>
  qc.invalidateQueries({
    predicate: (q) => {
      const key = String(q.queryKey[0]);
      return (
        key.startsWith('/api/me/nutrition/days/') ||
        key.startsWith('/api/me/nutrition/history') ||
        key.startsWith('/api/me/nutrition/meals') ||
        // «Частое» follows what is written (task 054).
        key.startsWith('/api/me/nutrition/frequent') ||
        // «Идея под остаток» is of what is left (task 057).
        key.startsWith('/api/me/nutrition/idea') ||
        key.startsWith('/api/foods')
      );
    },
  });
