import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { DayMealDto, FoodDto } from '@/shared/api';
import { MealCard } from './MealCard';

const plov: FoodDto = {
  id: 'plov',
  type: 'dish',
  source: 'athletic',
  name: 'Плов',
  brand: null,
  barcode: null,
  kcal: 193,
  protein: 8,
  fat: 9,
  carbs: 20,
  measures: [{ key: 'portion', grams: 300 }],
  translationStatus: 'reviewed',
  own: false,
  recent: false,
  attribution: null,
};
const meal: DayMealDto = {
  id: 'lunch',
  key: 'lunch',
  name: null,
  hidden: false,
  position: 1,
  entries: [
    {
      id: 'e1',
      mealId: 'lunch',
      food: plov,
      grams: 300,
      measureKey: 'portion',
      measureAmount: 1,
      nutrients: { kcal: 579, protein: 24, fat: 27, carbs: 60 },
    },
  ],
  total: { kcal: 579, protein: 24, fat: 27, carbs: 60 },
};

const renderCard = (props: Partial<Parameters<typeof MealCard>[0]> = {}) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MealCard
        meal={meal}
        date="2026-10-22"
        meals={[meal]}
        repeatable={false}
        onAdd={() => undefined}
        {...props}
      />
    </QueryClientProvider>,
  );

describe('MealCard', () => {
  it('the meal in one line, each entry with its amount, «Добавить» for this meal', () => {
    const onAdd = vi.fn();
    renderCard({ onAdd });
    expect(screen.getByRole('heading', { name: 'Обед' })).toBeTruthy();
    expect(screen.getByText('579 ккал · Б 24 · Ж 27 · У 60')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Плов\s*1 порция · 300 г\s*579/ })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Добавить в «Обед»' }));
    expect(onAdd).toHaveBeenCalledOnce();
    expect(screen.queryByRole('button', { name: /Повторить/ })).toBeNull();
  });

  it('an empty meal is one line: «Обед · пусто» and «Добавить» (task 058)', () => {
    const onAdd = vi.fn();
    renderCard({ meal: { ...meal, entries: [], total: { ...meal.total, kcal: 0 } }, onAdd });
    expect(screen.getByRole('heading', { name: 'Обед · пусто' })).toBeTruthy();
    expect(screen.queryByText(/ккал · Б/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Добавить в «Обед»' }));
    expect(onAdd).toHaveBeenCalledOnce();
  });

  it('«Повторить вчерашний обед» when yesterday had something here; a tap on an entry edits it', () => {
    renderCard({ repeatable: true });
    expect(screen.getByRole('button', { name: 'Повторить вчерашний обед' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Плов/ }));
    expect(screen.getByRole('dialog', { name: 'Плов' })).toBeTruthy();
    expect(screen.getByText('300 г · 579 ккал')).toBeTruthy();
  });
});
