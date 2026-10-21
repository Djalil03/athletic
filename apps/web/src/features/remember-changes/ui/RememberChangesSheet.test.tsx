import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { WorkoutChangeDto } from '@/shared/api';
import { RememberChangesSheet } from './RememberChangesSheet';

const named = (id: string, name: string) => ({ id, name });
const change = (patch: Partial<WorkoutChangeDto>): WorkoutChangeDto => ({
  index: 0,
  kind: 'replace',
  slotId: 'slot',
  exercise: null,
  previous: null,
  sets: null,
  previousSets: null,
  order: null,
  ...patch,
});
const CHANGES: WorkoutChangeDto[] = [
  change({
    index: 0,
    kind: 'replace',
    exercise: named('machine', 'Брусья в тренажёре'),
    previous: named('dip', 'Брусья'),
  }),
  change({ index: 1, kind: 'sets', exercise: named('calf', 'Икры'), sets: 4, previousSets: 3 }),
  change({ index: 2, kind: 'hide', exercise: named('gripper', 'Кистевой эспандер') }),
  change({ index: 3, kind: 'add', slotId: 'w1:3', exercise: named('push', 'Отжимания'), sets: 3 }),
  change({ index: 4, kind: 'reorder', slotId: null }),
];

let posted: unknown[] = [];
function serve(changes: WorkoutChangeDto[]) {
  posted = [];
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init?: RequestInit) => {
      if (url.includes('/program/overrides') && init?.method === 'POST') {
        posted.push(JSON.parse(init.body as string));
        return Promise.resolve(new Response('[]', { status: 200 }));
      }
      if (url.includes('/changes')) return Promise.resolve(new Response(JSON.stringify(changes)));
      return Promise.resolve(new Response('null'));
    }),
  );
}
afterEach(() => vi.unstubAllGlobals());

const renderSheet = () => {
  const onClose = vi.fn();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <RememberChangesSheet workoutId="w1" onClose={onClose} />
    </QueryClientProvider>,
  );
  return onClose;
};

describe('RememberChangesSheet', () => {
  it('a workout without changes: no sheet at all', async () => {
    serve([]);
    const onClose = renderSheet();
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('each change in words, switched off; "Запомнить" waits for a choice', async () => {
    serve(CHANGES);
    renderSheet();
    expect(await screen.findByRole('dialog', { name: 'Запомнить в программе?' })).toBeTruthy();
    const labels = screen.getAllByRole('switch').map((s) => s.closest('label')?.textContent);
    expect(labels).toEqual([
      'Брусья → Брусья в тренажёре',
      'Икры: 4 подхода вместо 3',
      'Без упражнения «Кистевой эспандер»',
      '+ Отжимания',
      'Новый порядок упражнений',
    ]);
    expect(screen.getAllByRole('switch').every((s) => !(s as HTMLInputElement).checked)).toBe(true);
    expect(screen.getByRole('button', { name: 'Запомнить' }).hasAttribute('disabled')).toBe(true);
    expect(screen.getByText('Изменится только ваша версия программы')).toBeTruthy();
  });

  it('remembers only what was switched on', async () => {
    serve(CHANGES);
    const onClose = renderSheet();
    const user = userEvent.setup();
    await user.click(await screen.findByRole('switch', { name: 'Брусья → Брусья в тренажёре' }));
    await user.click(screen.getByRole('switch', { name: '+ Отжимания' }));
    await user.click(screen.getByRole('button', { name: 'Запомнить' }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(posted).toEqual([{ workoutId: 'w1', changes: [0, 3] }]);
  });

  it('"Не нужно" closes and changes nothing', async () => {
    serve(CHANGES);
    const onClose = renderSheet();
    await userEvent.setup().click(await screen.findByRole('button', { name: 'Не нужно' }));
    expect(onClose).toHaveBeenCalled();
    expect(posted).toEqual([]);
  });
});
