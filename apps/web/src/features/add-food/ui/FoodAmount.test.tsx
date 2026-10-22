import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { FoodDto } from '@/shared/api';
import { FoodAmount } from './FoodAmount';

const food = (extra: Partial<FoodDto>): FoodDto => ({
  id: 'f',
  type: 'dish',
  source: 'athletic',
  name: 'Манты',
  brand: null,
  barcode: null,
  kcal: 211,
  protein: 10,
  fat: 11,
  carbs: 18,
  measures: [{ key: 'piece', grams: 45 }],
  translationStatus: 'reviewed',
  own: false,
  recent: false,
  attribution: null,
  ...extra,
});
const preview = () => screen.getByText(/^= /).textContent;

describe('FoodAmount (task 044)', () => {
  it('«2 штуки манты» → 90 г; to grams keeps 90; Enter adds by the measure', () => {
    const onAdd = vi.fn();
    render(<FoodAmount food={food({})} mealTitle="Обед" onAdd={onAdd} pending={false} />);
    expect(preview()).toBe('= 45 г · 95 ккал · Б 5 · Ж 5 · У 8');
    fireEvent.click(screen.getByRole('button', { name: 'Больше' }));
    fireEvent.click(screen.getByRole('button', { name: 'Больше' }));
    expect(preview()).toBe('= 90 г · 190 ккал · Б 9 · Ж 10 · У 16');
    fireEvent.click(screen.getByRole('button', { name: 'Добавить в «Обед»' }));
    expect(onAdd).toHaveBeenLastCalledWith({ measureKey: 'piece', amount: 2 });

    fireEvent.click(screen.getByRole('radio', { name: 'Граммы' }));
    expect(screen.getByLabelText<HTMLInputElement>('Граммы').value).toBe('90');
    fireEvent.click(screen.getByRole('button', { name: '150 г' }));
    expect(preview()).toBe('= 150 г · 317 ккал · Б 15 · Ж 17 · У 27');
    fireEvent.submit(screen.getByLabelText('Граммы'));
    expect(onAdd).toHaveBeenLastCalledWith({ grams: 150 });
  });

  it('a food without measures is counted in grams, 100 by default', () => {
    render(
      <FoodAmount
        food={food({
          name: 'Творог 5 %',
          measures: [],
          kcal: 121,
          protein: 17.2,
          fat: 5,
          carbs: 1.8,
        })}
        mealTitle="Завтрак"
        onAdd={() => undefined}
        pending={false}
      />,
    );
    expect(screen.queryByRole('radiogroup')).toBeNull();
    expect(preview()).toBe('= 100 г · 121 ккал · Б 17 · Ж 5 · У 2');
  });

  it('over 3 kg the button asks «Да, {n} г»', () => {
    render(
      <FoodAmount
        food={food({})}
        mealTitle="Обед"
        onAdd={() => undefined}
        pending={false}
        confirmGrams={3500}
      />,
    );
    expect(screen.getByRole('alert').textContent).toBe('Точно 3 500 г?');
    expect(screen.getByRole('button', { name: 'Да, 3 500 г' })).toBeTruthy();
  });
});
