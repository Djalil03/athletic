import { gymSwaps } from '@athletic/core';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import type { ExerciseDto } from '@/shared/api';
import { GymSwaps } from './GymSwaps';

const ex = (id: string, name: string, equipment: string[]): ExerciseDto => ({
  id,
  slug: id,
  name,
  technique: null,
  equipment,
  primaryMuscles: [],
  secondaryMuscles: [],
  movements: [],
  bodyweightLoaded: false,
  repTolerance: 1,
  mechanic: null,
});
const squat = ex('back-squat', 'Присед со штангой', ['barbell', 'rack']);
const goblet = ex('goblet-squat', 'Гоблет-присед с гирей', ['kettlebell']);
const bench = ex('bench-press', 'Жим штанги лёжа', ['barbell', 'bench']);

function Harness({ onChosen }: { onChosen: (c: Record<string, string>) => void }) {
  const [chosen, setChosen] = useState<Record<string, string>>({});
  // A gym without a barbell (5×5 at the start).
  const swaps = gymSwaps(
    [
      {
        slotId: 's1',
        exercise: squat,
        alternatives: [ex('leg-press', 'Жим ногами', ['machine']), goblet],
      },
      { slotId: 's2', exercise: bench, alternatives: [] },
    ],
    ['kettlebell', 'dumbbells', 'pull-up-bar'],
  );
  return (
    <GymSwaps
      swaps={swaps}
      chosen={chosen}
      onChange={(c) => {
        setChosen(c);
        onChosen(c);
      }}
    />
  );
}

describe('GymSwaps (task 035)', () => {
  it('«Нет в вашем зале»: a swap taken in one tap, given back in another', async () => {
    let chosen: Record<string, string> = {};
    render(<Harness onChosen={(c) => (chosen = c)} />);
    const user = userEvent.setup();
    expect(screen.getByRole('heading', { name: 'Нет в вашем зале' })).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Заменить на Гоблет-присед с гирей' }));
    expect(chosen).toEqual({ s1: 'goblet-squat' });
    expect(screen.getByText('Заменено на Гоблет-присед с гирей')).toBeTruthy();
    // No alternative in the gym: picked at the session.
    expect(screen.getByText(/Замены из программы нет/)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Вернуть' }));
    expect(chosen).toEqual({});
  });
});
