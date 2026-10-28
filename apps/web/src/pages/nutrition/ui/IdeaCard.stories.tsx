import type { Meta, StoryObj } from '@storybook/react-vite';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { getGetNutritionIdeaQueryKey, type FoodDto, type IdeaDto } from '@/shared/api';
import { IdeaCard } from './IdeaCard';

const food = (id: string, name: string): FoodDto => ({
  id,
  type: 'product',
  source: 'athletic',
  name,
  brand: null,
  barcode: null,
  kcal: 100,
  protein: 10,
  fat: 1,
  carbs: 10,
  measures: [],
  translationStatus: 'reviewed',
  own: false,
  recent: false,
  attribution: null,
});
const IDEA: IdeaDto = {
  remaining: { kcal: 1613, protein: 129 },
  items: [
    { food: food('chicken', 'Куриная грудка отварная'), grams: 200, kcal: 306, protein: 59.6 },
    { food: food('buckwheat', 'Гречка отварная'), grams: 200, kcal: 220, protein: 8.4 },
  ],
  kcal: 526,
  protein: 68,
  meal: { id: 'dinner', key: 'dinner', name: null, hidden: false, position: 2 },
};
const params = { date: '2026-10-28', localTime: '18:30' };
/** The idea in the cache, so the story needs no API. */
const client = () => {
  const qc = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity, retry: false } },
  });
  qc.setQueryData(getGetNutritionIdeaQueryKey(params), IDEA);
  return qc;
};

const meta = {
  title: 'pages/nutrition/IdeaCard',
  component: IdeaCard,
  args: { date: params.date, time: params.localTime },
  decorators: [
    (Story) => (
      <QueryClientProvider client={client()}>
        <div className="max-w-md">{Story()}</div>
      </QueryClientProvider>
    ),
  ],
} satisfies Meta<typeof IdeaCard>;
export default meta;
type Story = StoryObj<typeof meta>;

/** 18:30, 1 613 kcal and 129 g of protein left: chicken breast and buckwheat for dinner. */
export const Evening: Story = {};
