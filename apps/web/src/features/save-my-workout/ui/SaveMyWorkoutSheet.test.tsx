import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SaveMyWorkoutSheet, type SavedExercise } from './SaveMyWorkoutSheet';

const ex = (id: string, name: string, primaryMuscles: string[]) => ({ id, name, primaryMuscles });
const EXERCISES: SavedExercise[] = [
  { exercise: ex('row', 'Тяга штанги в наклоне', ['upper-back']), sets: 4 },
  { exercise: ex('pulldown', 'Тяга верхнего блока', ['upper-back']), sets: 3 },
  { exercise: ex('curl', 'Подъём на бицепс', ['biceps']), sets: 3 },
];

let posted: unknown[] = [];
beforeEach(() => {
  posted = [];
  vi.stubGlobal(
    'fetch',
    vi.fn((_url: string, init?: RequestInit) => {
      posted.push(JSON.parse(init?.body as string));
      return Promise.resolve(
        new Response(JSON.stringify({ id: 'w1', name: 'Спина', exercises: [], inPrograms: 0 }), {
          status: 201,
          headers: { 'content-type': 'application/json' },
        }),
      );
    }),
  );
});
afterEach(() => vi.unstubAllGlobals());

const renderSheet = (props: Partial<Parameters<typeof SaveMyWorkoutSheet>[0]> = {}) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <SaveMyWorkoutSheet open onOpenChange={() => undefined} exercises={EXERCISES} {...props} />
    </QueryClientProvider>,
  );

describe('SaveMyWorkoutSheet (task 038)', () => {
  it('named by the date and the two muscles it works most; every exercise 8–12 by default', async () => {
    renderSheet();
    const name = screen.getByLabelText<HTMLInputElement>('Название');
    expect(name.value).toMatch(/ · Верх спины и бицепс$/);
    expect(screen.getByText('4 × 8–12')).toBeTruthy();

    const user = userEvent.setup();
    // One less at the top for all of them.
    const to = screen.getByRole('group', { name: 'Повторений до' });
    await user.click(within(to).getByRole('button', { name: 'Меньше повторений' }));
    await user.click(screen.getByRole('button', { name: 'Сохранить' }));
    await waitFor(() => expect(posted).toHaveLength(1));
    expect(posted[0]).toMatchObject({
      exercises: [
        { exerciseId: 'row', sets: 4, repsMin: 8, repsMax: 11 },
        { exerciseId: 'pulldown', sets: 3, repsMin: 8, repsMax: 11 },
        { exerciseId: 'curl', sets: 3, repsMin: 8, repsMax: 11 },
      ],
    });
  });

  it('after a logged workout: the server copies it, nothing but its id and the name is sent', async () => {
    renderSheet({ fromWorkoutId: 'logged-1' });
    await userEvent.setup().click(screen.getByRole('button', { name: 'Сохранить' }));
    await waitFor(() => expect(posted).toHaveLength(1));
    expect(posted[0]).toEqual({ name: expect.any(String) as string, fromWorkoutId: 'logged-1' });
  });
});
