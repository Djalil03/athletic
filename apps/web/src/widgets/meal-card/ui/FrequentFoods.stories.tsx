import type { Meta, StoryObj } from '@storybook/react-vite';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { getListFrequentFoodsQueryKey, type FoodDto, type FrequentFoodDto } from '@/shared/api';
import { FrequentFoods } from './FrequentFoods';

const food = (id: string, name: string): FoodDto => ({
  id,
  type: 'product',
  source: 'athletic',
  name,
  brand: null,
  barcode: null,
  kcal: 100,
  protein: 10,
  fat: 5,
  carbs: 1,
  measures: [],
  translationStatus: 'reviewed',
  own: false,
  recent: false,
  attribution: null,
});
const ITEMS: FrequentFoodDto[] = [
  {
    food: food('kefir', 'Кефир 1 %'),
    pinId: 'p',
    grams: 250,
    measureKey: 'cup',
    measureAmount: 1,
    kcal: 100,
  },
  {
    food: food('cottage', 'Творог 5 %'),
    pinId: null,
    grams: 200,
    measureKey: null,
    measureAmount: null,
    kcal: 242,
  },
  {
    food: food('egg', 'Яйцо куриное'),
    pinId: null,
    grams: 110,
    measureKey: 'piece',
    measureAmount: 2,
    kcal: 173,
  },
  {
    food: food('banana', 'Банан'),
    pinId: null,
    grams: 120,
    measureKey: 'piece',
    measureAmount: 1,
    kcal: 107,
  },
];
/** The meal's «Частое» in the cache, so the story needs no API. */
const withFrequent = () => {
  const qc = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity, retry: false } },
  });
  qc.setQueryData(getListFrequentFoodsQueryKey({ mealId: 'breakfast' }), ITEMS);
  return qc;
};

const meta = {
  title: 'widgets/FrequentFoods',
  component: FrequentFoods,
  args: { mealId: 'breakfast', mealTitle: 'Завтрак', date: '2026-10-28' },
  decorators: [
    (Story) => (
      <QueryClientProvider client={withFrequent()}>
        <div className="max-w-md overflow-hidden px-4">{Story()}</div>
      </QueryClientProvider>
    ),
  ],
} satisfies Meta<typeof FrequentFoods>;
export default meta;
type Story = StoryObj<typeof meta>;

/** A pinned kefir first, then the most frequent of the breakfast. */
export const Breakfast: Story = {};
