import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EditSetSheet, type SetValues } from './EditSetSheet';

const SQUAT = {
  name: 'Присед со штангой',
  equipment: ['barbell', 'rack'],
  movements: ['squat'],
  primaryMuscles: ['quads'],
  bodyweightLoaded: false,
};
const BENCH = { ...SQUAT, name: 'Жим лёжа', movements: ['horizontal-push'], primaryMuscles: [] };

beforeEach(() => {
  // The profile: no dumbbell step set, the default one.
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.resolve(new Response('null', { status: 200 }))),
  );
});
afterEach(() => vi.unstubAllGlobals());

const open = (patch: Partial<Parameters<typeof EditSetSheet>[0]> = {}) => {
  const onDone = vi.fn<(v: SetValues) => void>();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <EditSetSheet
        open
        onOpenChange={vi.fn()}
        exercise={SQUAT}
        index={1}
        set={{ load: '50', reps: 12 }}
        plan={{ load: 50, reps: 12 }}
        previous={{ load: '50', reps: 10 }}
        last={{ load: 45, reps: 12 }}
        onDone={onDone}
        {...patch}
      />
    </QueryClientProvider>,
  );
  return { onDone, sheet: screen.getByRole('dialog', { name: 'Подход 2' }) };
};

describe('EditSetSheet (task 049, SPEC app-v2 W4)', () => {
  it('the weight moves by the step of the exercise: 5 kg for a squat, 2,5 for a bench', async () => {
    const { sheet, onDone } = open();
    const user = userEvent.setup();
    await user.click(within(sheet).getByRole('button', { name: 'Больше на 5 кг' }));
    await user.click(within(sheet).getByRole('button', { name: 'Меньше повторений' }));
    await user.click(within(sheet).getByRole('button', { name: 'Готово' }));
    expect(onDone).toHaveBeenCalledWith({ load: '55', reps: 11 });
  });

  it('a bench steps by 2,5 and the weight can be typed with a comma', async () => {
    const { sheet, onDone } = open({ exercise: BENCH });
    const user = userEvent.setup();
    await user.click(within(sheet).getByRole('button', { name: 'Меньше на 2,5 кг' }));
    expect(within(sheet).getByLabelText<HTMLInputElement>('Вес, кг').value).toBe('47,5');
    const field = within(sheet).getByLabelText('Вес, кг');
    await user.clear(field);
    await user.type(field, '48,75');
    await user.click(within(sheet).getByRole('button', { name: 'Готово' }));
    expect(onDone).toHaveBeenCalledWith({ load: '48,75', reps: 12 });
  });

  it('«Как в плане», «Как прошлый», «В прошлый раз» fill both numbers', async () => {
    const { sheet, onDone } = open({ set: { load: '40', reps: 8 } });
    const user = userEvent.setup();
    await user.click(within(sheet).getByRole('button', { name: 'Как прошлый · 50 × 10' }));
    expect(within(sheet).getByLabelText<HTMLInputElement>('Вес, кг').value).toBe('50');
    await user.click(within(sheet).getByRole('button', { name: 'В прошлый раз · 45 × 12' }));
    await user.click(within(sheet).getByRole('button', { name: 'Как в плане · 50 × 12' }));
    await user.click(within(sheet).getByRole('button', { name: 'Готово' }));
    expect(onDone).toHaveBeenCalledWith({ load: '50', reps: 12 });
  });

  it('without a plan, a set before or last time — no quick buttons', () => {
    const { sheet } = open({ plan: null, previous: null, last: null });
    expect(
      within(sheet).queryByRole('button', { name: /Как в плане|Как прошлый|В прошлый/ }),
    ).toBeNull();
  });

  it('pull-ups: the added weight, with «+» on the buttons', () => {
    const { sheet } = open({
      exercise: { ...BENCH, name: 'Подтягивания', bodyweightLoaded: true, equipment: [] },
      set: { load: '20', reps: 5 },
      plan: { load: 22.5, reps: 5 },
      previous: null,
      last: null,
    });
    expect(within(sheet).getByLabelText('Отягощение, кг')).toBeTruthy();
    expect(within(sheet).getByRole('button', { name: 'Как в плане · +22,5 × 5' })).toBeTruthy();
  });
});
