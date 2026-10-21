import type { ProgressionMethod } from '@athletic/core';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import type { FieldErrors } from '@/shared/lib';
import { ProgressionField } from './ProgressionField';

function Variant({ start, errors = {} }: { start: ProgressionMethod; errors?: FieldErrors }) {
  const [value, setValue] = useState(start);
  return <ProgressionField value={value} onChange={setValue} errors={errors} />;
}

const chips = () =>
  screen
    .queryAllByRole('button', { name: /^Убрать .* кг$/ })
    .map((b) => b.getAttribute('aria-label'));

describe('ProgressionField', () => {
  it('"no increases" and back brings the author’s steps back, not the defaults', async () => {
    const user = userEvent.setup();
    render(<Variant start={{ type: 'waveReview', increments: [1.25, 2.5, 3.75] }} />);
    const method = screen.getByRole('combobox', { name: 'Прогрессия' });
    await user.selectOptions(method, 'none');
    expect(chips()).toEqual([]);
    await user.selectOptions(method, 'waveReview');
    expect(chips()).toEqual(['Убрать 1,25 кг', 'Убрать 2,5 кг', 'Убрать 3,75 кг']);
  });

  it('a variant that never had steps starts with 2,5 and 5', async () => {
    const user = userEvent.setup();
    render(<Variant start={{ type: 'none' }} />);
    await user.selectOptions(screen.getByRole('combobox', { name: 'Прогрессия' }), 'waveReview');
    expect(chips()).toEqual(['Убрать 2,5 кг', 'Убрать 5 кг']);
  });

  it('a wrong step is named and its button described by the error', () => {
    render(
      <Variant
        start={{ type: 'waveReview', increments: [2.5, 3, 5] }}
        errors={{ 'increments.1': 'not_a_multiple' }}
      />,
    );
    expect(screen.getByText('3 кг: Кратно 1,25 кг')).toBeTruthy();
    const wrong = screen.getByRole('button', { name: 'Убрать 3 кг' });
    expect(wrong.getAttribute('aria-describedby')).toBeTruthy();
    expect(
      screen.getByRole('button', { name: 'Убрать 5 кг' }).getAttribute('aria-describedby'),
    ).toBeNull();
    // The add field is fine: the error is the chip's.
    expect(screen.getByLabelText('Новая прибавка, кг').getAttribute('aria-invalid')).toBeNull();
  });
});
