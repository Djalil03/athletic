import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { ExerciseResultDto, WorkoutResultDto } from '@/shared/api';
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

const renderResult = (
  results: ExerciseResultDto[],
  more: Partial<Omit<WorkoutResultDto, 'results'>> = {},
) =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <WorkoutResult
        result={{
          workoutId: 'w',
          results,
          durationMinutes: null,
          tonnage: 0,
          records: [],
          ...more,
        }}
        exercises={{
          squat: { name: 'Присед', bodyweightLoaded: false },
          curl: { name: 'Сгибания на бицепс', bodyweightLoaded: false },
        }}
        sessionName="Тренировка A"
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
    const curl = screen.getByText('Сгибания на бицепс').closest('li')!;
    expect(curl.textContent).toContain('Первый раз — записано');
    expect(curl.textContent).not.toContain('1ПМ');
  });

  it('a main lift whose first session set the 1RM keeps «посчитан 1ПМ»', () => {
    renderResult([result({ exerciseId: 'squat', oneRepMaxAfter: 92.5 })]);
    expect(screen.getByText(/Первый раз — по этим подходам посчитан 1ПМ/)).toBeTruthy();
  });

  it('W9: the session and its minutes, tonnes, records and gains as the API gives them', () => {
    renderResult(
      [
        result({
          exerciseId: 'squat',
          outcome: 'complete',
          nextLoad: 55,
          suggestion: 'increase',
          isPr: true,
        }),
        result({ exerciseId: 'curl', outcome: 'complete', nextLoad: 12, suggestion: 'hold' }),
      ],
      { durationMinutes: 52, tonnage: 3720, records: [{ exerciseId: 'squat', oneRepMax: 72.5 }] },
    );
    expect(screen.getByText('Тренировка A · 52 мин')).toBeTruthy();
    expect(screen.getByText('тонн').parentElement?.textContent).toContain('3,7');
    expect(screen.getByText('рекорд').parentElement?.textContent).toContain('1');
    expect(screen.getByText('прибавка').parentElement?.textContent).toContain('1');
    const squat = screen.getByText('Присед').closest('li')!;
    expect(squat.textContent).toContain('Рекорд');
    expect(squat.textContent).toContain('В следующий раз: 55 кг');
    expect(screen.getByText('Сгибания на бицепс').closest('li')!.textContent).toContain(
      'Держим 12 кг',
    );
  });

  it('«Стритлифтинг», every set done: the wave says the weight grows, and it counts (task 058)', () => {
    // A wave slot: no next load, the 1RM waits for the review of the wave.
    renderResult([
      result({
        exerciseId: 'squat',
        outcome: 'complete',
        oneRepMaxBefore: 100,
        oneRepMaxAfter: 100,
      }),
      result({ exerciseId: 'curl', position: 1, outcome: 'complete' }),
    ]);
    expect(screen.getByText(/на следующей неделе вес подрастёт/)).toBeTruthy();
    expect(screen.getByText('прибавки').parentElement?.textContent).toContain('2');
  });

  it.each([
    [2, 'рекорда', 'прибавки'],
    [5, 'рекордов', 'прибавок'],
  ])('%i: «%s», «%s»', (n, records, gains) => {
    const many = Array.from({ length: n }, (_, i) =>
      result({ exerciseId: 'squat', position: i, suggestion: 'increase', nextLoad: 50 }),
    );
    renderResult(many, { records: many.map(() => ({ exerciseId: 'squat', oneRepMax: 70 })) });
    expect(screen.getByText(records)).toBeTruthy();
    expect(screen.getByText(gains)).toBeTruthy();
  });
});
