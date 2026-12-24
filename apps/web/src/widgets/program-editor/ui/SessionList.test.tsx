import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { emptyProgram, newSession, newSlot, type ProgramForm } from '@/entities/program';
import type { FieldErrors } from '@/shared/lib';
import { SessionList } from './SessionList';

const program = (sessions: number): ProgramForm => {
  const base = emptyProgram();
  return {
    ...base,
    variants: ['strength'],
    sessions: Array.from({ length: sessions }, (_, i) => {
      const s = newSession(`s${String(i + 1)}`);
      s.name = { ru: `Тренировка ${String(i + 1)}`, kk: '', en: '' };
      const slot = newSlot(['strength'], 'ex1');
      slot.rules = { strength: { type: 'straight', sets: 3, reps: 5 } };
      s.exercises = [slot, { ...slot, uid: `${slot.uid}-b` }];
      s.id = `id${String(i)}`;
      return s;
    }),
  };
};

const options = [{ id: 'ex1', name: 'Присед', bodyweightLoaded: false, repTolerance: 1 }];
const noop = () => undefined;

describe('SessionList: sessions are rows until opened (task 063)', () => {
  it('several: all collapsed, each with its name, exercises and sets', () => {
    render(<SessionList value={program(3)} onChange={noop} errors={{}} exercises={options} />);
    const rows = screen.getAllByRole('button', { expanded: false });
    expect(rows).toHaveLength(3);
    expect(rows[0]?.textContent).toContain('Тренировка 1');
    expect(rows[0]?.textContent).toContain('2 упр. · 6 подх.');
    expect(screen.queryByRole('button', { name: 'Добавить упражнение' })).toBeNull();
  });

  it('opens on a tap and closes on the next', async () => {
    const user = userEvent.setup();
    render(<SessionList value={program(3)} onChange={noop} errors={{}} exercises={options} />);
    const [first] = screen.getAllByRole('button', { expanded: false });
    await user.click(first);
    expect(screen.getAllByRole('button', { name: 'Добавить упражнение' })).toHaveLength(1);
    await user.click(screen.getByRole('button', { expanded: true }));
    expect(screen.queryByRole('button', { name: 'Добавить упражнение' })).toBeNull();
  });

  it('a lone session is open', () => {
    render(<SessionList value={program(1)} onChange={noop} errors={{}} exercises={options} />);
    expect(screen.getByRole('button', { name: 'Добавить упражнение' })).toBeTruthy();
  });

  it('an error in the third one opens it, marks the row, and the field is there to focus', () => {
    const errors: FieldErrors = { 'sessions.2.exercises.0.rules.strength.reps': 'out_of_range' };
    const { rerender } = render(
      <SessionList value={program(3)} onChange={noop} errors={{}} exercises={options} />,
    );
    expect(screen.queryByText('Ошибка')).toBeNull();
    rerender(
      <SessionList value={program(3)} onChange={noop} errors={errors} exercises={options} />,
    );
    expect(screen.getByText('Ошибка')).toBeTruthy();
    const open = screen.getAllByRole('button', { expanded: true });
    expect(open).toHaveLength(1);
    expect(open[0]?.textContent).toContain('Тренировка 3');
    expect(document.querySelector('[aria-invalid="true"]')).not.toBeNull();
  });
});
