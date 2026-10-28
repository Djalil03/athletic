import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { ExerciseResultDto } from '@/shared/api';
import { WorkoutResult } from './WorkoutResult';

const result = (r: Partial<ExerciseResultDto>): ExerciseResultDto => ({
  exerciseId: 'curl',
  position: 0,
  outcome: 'firstSession',
  missedReps: 0,
  oneRepMaxBefore: null,
  oneRepMaxAfter: null,
  nextLoad: null,
  suggestion: null,
  isPr: false,
  ...r,
});

const renderResult = (results: ExerciseResultDto[]) =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <WorkoutResult
        result={{ workoutId: 'w', results, durationMinutes: null, tonnage: 0, records: [] }}
        exercises={{
          squat: { name: 'Присед', bodyweightLoaded: false },
          curl: { name: 'Сгибания на бицепс', bodyweightLoaded: false },
        }}
        position={{ block: 0, week: 0 }}
        loggedSessionId="s"
        onDone={() => undefined}
      />
    </QueryClientProvider>,
  );

describe('WorkoutResult (046)', () => {
  it('an accessory after its first session: «Первый раз — записано», no word of the 1RM', () => {
    renderResult([
      result({
        exerciseId: 'squat',
        oneRepMaxBefore: 100,
        oneRepMaxAfter: 100,
        outcome: 'complete',
      }),
      result({ exerciseId: 'curl' }),
    ]);
    const curl = screen.getByText('Сгибания на бицепс').parentElement!;
    expect(curl.textContent).toContain('Первый раз — записано');
    expect(curl.textContent).not.toContain('1ПМ');
  });

  it('a main lift whose first session set the 1RM keeps «посчитан 1ПМ»', () => {
    renderResult([result({ exerciseId: 'squat', oneRepMaxAfter: 92.5 })]);
    expect(screen.getByText(/Первый раз — по этим подходам посчитан 1ПМ/)).toBeTruthy();
  });
});
