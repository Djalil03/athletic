import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ExerciseDto } from '@/shared/api';
import { MyWorkoutEditor, type EditedWorkout } from './MyWorkoutEditor';

const ex = (id: string, name: string): ExerciseDto => ({
  id,
  slug: id,
  name,
  technique: null,
  equipment: [],
  primaryMuscles: [],
  secondaryMuscles: [],
  movements: [],
  bodyweightLoaded: false,
  repTolerance: 1,
  mechanic: null,
});
const START: EditedWorkout = {
  name: 'Спина',
  exercises: [
    { id: 's1', exercise: ex('row', 'Тяга штанги'), sets: 3, repsMin: 8, repsMax: 12 },
    { id: 's2', exercise: ex('curl', 'Подъём на бицепс'), sets: 2, repsMin: 8, repsMax: 12 },
  ],
};

beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.resolve(new Response('null', { status: 200 }))),
  );
});
afterEach(() => vi.unstubAllGlobals());

function Harness({ onValue }: { onValue: (v: EditedWorkout) => void }) {
  const [value, setValue] = useState(START);
  return (
    <MyWorkoutEditor
      value={value}
      onChange={(v) => {
        setValue(v);
        onValue(v);
      }}
      errors={{ 'exercises.1.repsMax': 'reps_out_of_range' }}
    />
  );
}

describe('MyWorkoutEditor (task 038)', () => {
  it('the range of one exercise to 6–10, a set more, the order changed; the API error at its field', async () => {
    let value = START;
    render(
      <QueryClientProvider client={new QueryClient()}>
        <Harness onValue={(v) => (value = v)} />
      </QueryClientProvider>,
    );
    const user = userEvent.setup();
    const from = screen.getByRole('group', { name: 'Тяга штанги: повторений от' });
    const to = screen.getByRole('group', { name: 'Тяга штанги: повторений до' });
    for (let i = 0; i < 2; i++)
      await user.click(within(from).getByRole('button', { name: 'Меньше повторений' }));
    for (let i = 0; i < 2; i++)
      await user.click(within(to).getByRole('button', { name: 'Меньше повторений' }));
    expect(screen.getByText('Повторения: от 6 до 10')).toBeTruthy();
    const sets = screen.getByRole('group', { name: 'Тяга штанги: подходы' });
    await user.click(within(sets).getByRole('button', { name: 'Больше подходов' }));
    expect(value.exercises[0]).toMatchObject({ id: 's1', sets: 4, repsMin: 6, repsMax: 10 });

    await user.click(screen.getAllByRole('button', { name: 'Ниже' })[0]);
    expect(value.exercises.map((e) => e.exercise.id)).toEqual(['curl', 'row']);
    expect(screen.getByText('Повторений — от 1 до 20')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Убрать: Тяга штанги' }));
    expect(value.exercises.map((e) => e.id)).toEqual(['s2']);
  });
});
