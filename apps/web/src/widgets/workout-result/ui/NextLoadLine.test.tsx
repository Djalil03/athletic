import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { ExerciseResultDto } from '@/shared/api';
import { NextLoadLine } from './WorkoutResult';

const result = (patch: Partial<ExerciseResultDto>): ExerciseResultDto => ({
  exerciseId: 'bench',
  position: 0,
  outcome: 'complete',
  missedReps: 0,
  oneRepMaxBefore: null,
  oneRepMaxAfter: null,
  nextLoad: 42.5,
  suggestion: 'increase',
  isPr: false,
  ...patch,
});

describe('NextLoadLine (task 036)', () => {
  it('up a step, the same, the weight just picked; a 1RM slot says nothing', () => {
    const { rerender, container } = render(
      <NextLoadLine result={result({})} bodyweightLoaded={false} />,
    );
    expect(screen.getByText('В следующий раз: 42,5 кг')).toBeTruthy();
    rerender(
      <NextLoadLine
        result={result({ nextLoad: 40, suggestion: 'hold' })}
        bodyweightLoaded={false}
      />,
    );
    expect(screen.getByText('Держим 40 кг — добери повторения')).toBeTruthy();
    rerender(
      <NextLoadLine
        result={result({ nextLoad: 40, suggestion: 'start' })}
        bodyweightLoaded={false}
      />,
    );
    expect(screen.getByText('Стартовый вес: 40 кг')).toBeTruthy();
    rerender(
      <NextLoadLine result={result({ nextLoad: 10, suggestion: 'start' })} bodyweightLoaded />,
    );
    expect(screen.getByText('Стартовый вес: +10 кг')).toBeTruthy();
    rerender(
      <NextLoadLine
        result={result({ nextLoad: null, suggestion: null })}
        bodyweightLoaded={false}
      />,
    );
    expect(container.textContent).toBe('');
  });
});
