import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { DayTotals } from './DayTotals';

const targets = { kcal: 2650, protein: 160, fat: 72, carbs: 340 };

describe('DayTotals', () => {
  it('the ring and the bars tell the screen reader what was eaten of the target', () => {
    render(
      <DayTotals
        total={{ kcal: 1840, protein: 98, fat: 51, carbs: 230 }}
        targets={targets}
        against={{ kcal: -810, protein: -62, fat: -21, carbs: -110 }}
      />,
    );
    expect(screen.getByRole('img', { name: 'Ккал: 1 840 из 2 650' })).toBeTruthy();
    expect(screen.getByRole('img', { name: 'Белки: 98 из 160 г' })).toBeTruthy();
    expect(screen.getByText('Осталось 810 ккал')).toBeTruthy();
  });

  it('over the target is a number', () => {
    render(
      <DayTotals
        total={{ kcal: 2770, protein: 171, fat: 70, carbs: 330 }}
        targets={targets}
        against={{ kcal: 120, protein: 11, fat: -2, carbs: -10 }}
      />,
    );
    expect(screen.getByText('+120 ккал')).toBeTruthy();
    expect(screen.getByText('+11 г')).toBeTruthy();
  });
});
