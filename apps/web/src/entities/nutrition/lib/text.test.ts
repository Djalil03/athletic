import { describe, expect, it } from 'vitest';
import i18n from '@/shared/i18n';
import { amountText, macrosText, mealTitle } from './text';

const t = i18n.t.bind(i18n);

describe('nutrition texts', () => {
  it('a meal by its key or its own name', () => {
    expect(mealTitle({ key: 'breakfast', name: null }, t)).toBe('Завтрак');
    expect(mealTitle({ key: 'breakfast', name: 'Ранний завтрак' }, t)).toBe('Ранний завтрак');
  });

  it('«1 порция · 300 г», «2 штуки · 90 г», «1,5 порции», «150 г»', () => {
    expect(amountText({ grams: 300, measureKey: 'portion', measureAmount: 1 }, t, 'ru')).toBe(
      '1 порция · 300 г',
    );
    expect(amountText({ grams: 90, measureKey: 'piece', measureAmount: 2 }, t, 'ru')).toBe(
      '2 штуки · 90 г',
    );
    expect(amountText({ grams: 450, measureKey: 'portion', measureAmount: 1.5 }, t, 'ru')).toBe(
      '1,5 порции · 450 г',
    );
    expect(amountText({ grams: 5, measureKey: 'piece', measureAmount: 5 }, t, 'ru')).toBe(
      '5 штук · 5 г',
    );
    expect(amountText({ grams: 150, measureKey: null, measureAmount: null }, t, 'ru')).toBe(
      '150 г',
    );
  });

  it('one line of a meal', () => {
    expect(macrosText({ kcal: 1840.4, protein: 42.2, fat: 18, carbs: 70 }, t, 'ru')).toBe(
      // Intl groups with a no-break space, so the number never wraps.
      '1 840 ккал · Б 42 · Ж 18 · У 70',
    );
  });
});
