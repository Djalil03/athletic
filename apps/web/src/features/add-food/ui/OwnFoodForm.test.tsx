import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { FoodDto } from '@/shared/api';
import { FoodCardSheet } from './FoodCardSheet';
import { OwnFoodForm } from './OwnFoodForm';

const guess: FoodDto = {
  id: 'own-1',
  type: 'product',
  source: 'estimate',
  name: 'Опунция жареная',
  brand: null,
  barcode: null,
  kcal: 150,
  protein: 1,
  fat: 9,
  carbs: 15,
  measures: [],
  translationStatus: 'reviewed',
  own: true,
  recent: false,
  attribution: null,
};

let patches: { url: string; body: unknown }[] = [];
beforeEach(() => {
  patches = [];
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init?: RequestInit) => {
      const body = JSON.parse((init?.body as string | undefined) ?? '{}') as Partial<FoodDto>;
      if (init?.method === 'PATCH') patches.push({ url, body });
      return Promise.resolve(
        new Response(JSON.stringify({ ...guess, ...body, source: 'user' }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        }),
      );
    }),
  );
});
afterEach(() => vi.unstubAllGlobals());

describe('«примерно» (task 058)', () => {
  it('the card says it is a guess and offers to correct it', async () => {
    const onFix = vi.fn();
    render(
      <FoodCardSheet
        food={guess}
        onClose={() => undefined}
        onChoose={() => undefined}
        onFix={onFix}
      />,
    );
    expect(screen.getByText('примерно')).toBeTruthy();
    expect(screen.getByText('КБЖУ — оценка. Поправь, если знаешь точнее')).toBeTruthy();
    await userEvent.setup().click(screen.getByRole('button', { name: 'Поправить' }));
    expect(onFix).toHaveBeenCalledWith(guess);
  });

  it('corrected: its values in the fields, «Сохранить» sends a PATCH, no grams eaten', async () => {
    const onSaved = vi.fn();
    render(
      <QueryClientProvider client={new QueryClient()}>
        <OwnFoodForm
          initialName=""
          mealTitle="Обед"
          pending={false}
          editing={guess}
          onCreated={() => undefined}
          onSaved={onSaved}
        />
      </QueryClientProvider>,
    );
    expect(screen.queryByLabelText(/Сколько съели/)).toBeNull();
    const kcal = screen.getByRole('textbox', { name: /Калории|ккал/i });
    expect((kcal as HTMLInputElement).value).toBe('150');
    const user = userEvent.setup();
    await user.clear(kcal);
    await user.type(kcal, '180');
    await user.click(screen.getByRole('button', { name: 'Сохранить' }));
    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    expect(patches).toEqual([
      {
        url: '/api/me/foods/own-1',
        body: { name: 'Опунция жареная', kcal: 180, protein: 1, fat: 9, carbs: 15, measures: [] },
      },
    ]);
  });
});
