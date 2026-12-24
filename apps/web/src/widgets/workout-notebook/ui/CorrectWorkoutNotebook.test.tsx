import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { WorkoutHistoryItemDto } from '@/shared/api';
import { Toaster } from '@/shared/ui';
import { CorrectWorkoutNotebook } from './CorrectWorkoutNotebook';

const workout: WorkoutHistoryItemDto = {
  id: 'w1',
  kind: 'program',
  performedOn: '2026-10-20',
  notes: null,
  editable: true,
  sessionName: 'Турник',
  readiness: 'green',
  block: 1,
  week: 0,
  phase: 'accumulation',
  durationMinutes: null,
  tonnage: 0,
  exercises: [
    {
      exerciseId: 'pull',
      name: 'Подтягивания с отягощением',
      bodyweightLoaded: true,
      sets: [
        { id: 's1', load: 22.5, totalLoad: 102.5, reps: 5, restSeconds: null, kind: 'working' },
        { id: 's2', load: 22.5, totalLoad: 102.5, reps: 5, restSeconds: 130, kind: 'working' },
      ],
      outcome: 'miss',
      missedReps: 2,
      oneRepMaxBefore: 130,
      oneRepMaxAfter: 127.5,
      isPr: false,
    },
  ],
};

let sent: { method?: string; body: unknown }[] = [];
function serve(status = 200, body: unknown = { workoutId: 'w1', results: [] }) {
  sent = [];
  vi.stubGlobal(
    'fetch',
    vi.fn((_url: string, init?: RequestInit) => {
      sent.push({
        method: init?.method,
        body: init?.body ? JSON.parse(init.body as string) : null,
      });
      return Promise.resolve(
        new Response(JSON.stringify(body), {
          status,
          headers: { 'content-type': 'application/json' },
        }),
      );
    }),
  );
}
afterEach(() => vi.unstubAllGlobals());

const renderNotebook = () => {
  const onSaved = vi.fn();
  const onLocked = vi.fn();
  const onCancel = vi.fn();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <CorrectWorkoutNotebook
        workout={workout}
        onSaved={onSaved}
        onLocked={onLocked}
        onCancel={onCancel}
      />
      <Toaster />
    </QueryClientProvider>,
  );
  return { onSaved, onLocked, onCancel };
};

describe('CorrectWorkoutNotebook', () => {
  it('only weights, reps and the note: no tick, nothing to add, remove or move', () => {
    serve();
    renderNotebook();
    expect(screen.getByRole('heading', { name: 'Турник' })).toBeTruthy();
    expect(screen.queryAllByRole('checkbox')).toHaveLength(0);
    expect(screen.queryByRole('button', { name: '+ подход' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Упражнение' })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Действия/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Перетащить/ })).toBeNull();
    // The timed rest stays with its set.
    expect(screen.getByText('отдых 2:10')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Сохранить изменения' })).toBeTruthy();
  });

  it('«Отмена» goes back and sends nothing (066)', async () => {
    serve();
    const { onCancel } = renderNotebook();
    await userEvent.setup().click(screen.getByRole('button', { name: 'Отмена' }));
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(sent).toEqual([]);
  });

  it('reps 5 → 7 and a note: PATCH with every set by its id', async () => {
    serve();
    const { onSaved } = renderNotebook();
    const user = userEvent.setup();
    const more = screen.getAllByRole('button', { name: 'Больше повторений' });
    await user.click(more[0]);
    await user.click(more[0]);
    await user.type(screen.getByLabelText('Заметка к тренировке'), 'исправил');
    await user.click(screen.getByRole('button', { name: 'Сохранить изменения' }));
    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    expect(sent.find((r) => r.method === 'PATCH')?.body).toEqual({
      sets: [
        { setLogId: 's1', load: 22.5, reps: 7 },
        { setLogId: 's2', load: 22.5, reps: 5 },
      ],
      notes: 'исправил',
    });
    expect(await screen.findByText('Изменения сохранены')).toBeTruthy();
  });

  it('a weight that is not a number is not sent', async () => {
    serve();
    const { onSaved } = renderNotebook();
    const user = userEvent.setup();
    const field = screen.getByRole('textbox', { name: 'Подход 1, кг' });
    await user.clear(field);
    await user.type(field, 'abc');
    await user.click(screen.getByRole('button', { name: 'Сохранить изменения' }));
    expect(screen.getByText('Вес — от 0 до 1000 кг')).toBeTruthy();
    expect(sent.filter((r) => r.method === 'PATCH')).toHaveLength(0);
    expect(onSaved).not.toHaveBeenCalled();
  });

  it('the block closed meanwhile: "Блок уже закрыт", the notebook closes', async () => {
    serve(409, { statusCode: 409, message: 'workout_locked' });
    const { onSaved, onLocked } = renderNotebook();
    await userEvent.setup().click(screen.getByRole('button', { name: 'Сохранить изменения' }));
    await waitFor(() => expect(onLocked).toHaveBeenCalled());
    expect(await screen.findByText('Блок уже закрыт, исправить нельзя')).toBeTruthy();
    expect(onSaved).not.toHaveBeenCalled();
  });
});
