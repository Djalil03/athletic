import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { initialEntry } from '@/entities/workout';
import type { PlannedExerciseDto } from '@/shared/api';
import { ExerciseCard } from './ExerciseCard';

/** Week 1 of a new block: weighted pull-ups +25 kg × 6–8, the last block's week 1 at +22,5. */
const pullUps = (patch: Partial<PlannedExerciseDto> = {}): PlannedExerciseDto => ({
  sessionExerciseId: 'slot-1',
  source: 'template',
  exercise: {
    id: 'pull-up',
    slug: 'weighted-pull-up',
    name: 'Подтягивания с отягощением',
    equipment: [],
    primaryMuscles: [],
    secondaryMuscles: [],
    movements: [],
    bodyweightLoaded: true,
    repTolerance: 1,
  },
  alternatives: [],
  role: 'main',
  sets: 3,
  repsMin: 6,
  repsMax: 8,
  deload: false,
  needsOneRepMax: false,
  prescribedLoad: 25,
  totalLoad: 105,
  percent: 0.8,
  belowBodyweight: false,
  oneRepMax: 130,
  previousLoad: 22.5,
  ...patch,
});

function Workout({ planned }: { planned: PlannedExerciseDto }) {
  const [entry, setEntry] = useState(() => initialEntry(planned));
  return (
    <ExerciseCard
      planned={planned}
      entry={entry}
      phase="accumulation"
      expanded
      onExpand={() => undefined}
      onChange={(update) => setEntry(update)}
    />
  );
}

const load = (n: number) =>
  screen.getByRole<HTMLInputElement>('textbox', { name: `Подход ${n}, кг` }).value;
const hint = () => screen.queryByText(/Тяжело идёт\?/);

/** Sets the reps of set n (from the plan's 6) and ticks it. */
async function tick(n: number, reps: number) {
  const user = userEvent.setup();
  const less = screen.getByRole('group', { name: `Подход ${n}, повторения` });
  for (let r = 6; r > reps; r--) {
    await user.click(less.querySelector('button')!);
  }
  await user.click(screen.getByRole('checkbox', { name: `Подход ${n}` }));
}

describe('ExerciseCard: lowering hint', () => {
  it('offers the last block weight after a clear miss; "lower" changes only the sets left', async () => {
    render(<Workout planned={pullUps()} />);
    expect(hint()).toBeNull();

    await tick(1, 3);
    expect(hint()?.textContent).toBe('Тяжело идёт? Снизить до +22,5 кг на оставшиеся подходы');

    await userEvent.setup().click(screen.getByRole('button', { name: 'Снизить' }));
    expect([load(1), load(2), load(3)]).toEqual(['25', '22,5', '22,5']);
    expect(hint()).toBeNull();
    // The lighter sets say so, without alarm; the done one at plan does not.
    expect(screen.getAllByText('ниже плана')).toHaveLength(2);
  });

  it('without a last block: the plan −5 %', async () => {
    render(<Workout planned={pullUps({ previousLoad: null })} />);
    await tick(1, 3);
    expect(hint()?.textContent).toContain('+23,75 кг');
  });

  it('a near miss (6 → 4) is not a reason', async () => {
    render(<Workout planned={pullUps()} />);
    await tick(1, 4);
    expect(hint()).toBeNull();
  });

  it('accessories never get it', async () => {
    render(<Workout planned={pullUps({ role: 'accessory' })} />);
    await tick(1, 2);
    expect(hint()).toBeNull();
  });

  it('"no, thanks" closes it for this workout: another miss does not bring it back', async () => {
    render(<Workout planned={pullUps({ sets: 4 })} />);
    await tick(1, 3);
    await userEvent.setup().click(screen.getByRole('button', { name: 'Не надо' }));
    expect(hint()).toBeNull();
    await tick(2, 2);
    expect(hint()).toBeNull();
    expect([load(2), load(3)]).toEqual(['25', '25']);
  });

  it('after "lower" it does not come back either', async () => {
    render(<Workout planned={pullUps({ sets: 4 })} />);
    await tick(1, 3);
    await userEvent.setup().click(screen.getByRole('button', { name: 'Снизить' }));
    await tick(2, 2);
    expect(hint()).toBeNull();
  });

  it('weight and reps take any value by hand, the buttons step by 1,25', async () => {
    const user = userEvent.setup();
    render(<Workout planned={pullUps()} />);
    const field = screen.getByRole('textbox', { name: 'Подход 1, кг' });
    await user.clear(field);
    await user.type(field, '17.5');
    expect(load(1)).toBe('17.5');
    await user.click(screen.getAllByRole('button', { name: 'Больше вес' })[0]);
    expect(load(1)).toBe('18,75');
    await user.click(screen.getAllByRole('button', { name: 'Меньше вес' })[1]);
    expect(load(2)).toBe('23,75');
  });
});
