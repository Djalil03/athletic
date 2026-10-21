import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { emptyProgram, type ProgramForm } from '@/entities/program';
import { HeaderFields } from './HeaderFields';

const start = (): ProgramForm => ({
  ...emptyProgram(),
  variants: ['strength', 'volume'],
  progression: {
    strength: { type: 'waveReview', increments: [2.5, 5] },
    volume: { type: 'none' },
  },
});

/** Every form the header passed on; the last one is what the editor holds. */
const changes: ProgramForm[] = [];
const latest = () => changes.at(-1) ?? start();
function Header() {
  const [f, setF] = useState(start);
  const onChange = (next: ProgramForm) => {
    changes.push(next);
    setF(next);
  };
  return <HeaderFields value={f} onChange={onChange} errors={{}} />;
}

describe('HeaderFields: variants', () => {
  it('typing the other variant’s name keeps both methods and says "duplicate"', async () => {
    const user = userEvent.setup();
    render(<Header />);
    changes.length = 0;
    const volume = screen.getByRole<HTMLInputElement>('textbox', { name: 'Варианты 2' });
    await user.clear(volume);
    await user.type(volume, 'strength');
    expect(volume.value).toBe('strength');
    expect(screen.getByText('Повторяется')).toBeTruthy();
    // The form still has the last unique name (a prefix), with volume's method.
    expect(latest().variants).toEqual(['strength', 'strengt']);
    expect(latest().progression.strength).toEqual({ type: 'waveReview', increments: [2.5, 5] });
    expect(latest().progression.strengt).toEqual({ type: 'none' });

    await user.clear(volume);
    await user.type(volume, 'volume');
    expect(latest().variants).toEqual(['strength', 'volume']);
    expect(latest().progression).toEqual(start().progression);
    expect(screen.queryByText('Повторяется')).toBeNull();
  });

  it('a step typed but not added does not move to another variant when one is removed', async () => {
    const user = userEvent.setup();
    render(<Header />);
    const [strengthStep] = screen.getAllByLabelText('Новая прибавка, кг');
    await user.type(strengthStep, '7.5');
    await user.click(screen.getByRole('button', { name: 'Убрать вариант strength' }));
    await user.selectOptions(screen.getByRole('combobox', { name: 'Прогрессия' }), 'waveReview');
    expect(screen.getByLabelText<HTMLInputElement>('Новая прибавка, кг').value).toBe('');
  });
});
