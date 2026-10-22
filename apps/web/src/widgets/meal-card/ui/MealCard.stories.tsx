import type { Meta, StoryObj } from '@storybook/react-vite';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { DayMealDto, EntryDto, FoodDto } from '@/shared/api';
import { MealCard } from './MealCard';

const food = (name: string, extra: Partial<FoodDto> = {}): FoodDto => ({
  id: name,
  type: 'dish',
  source: 'athletic',
  name,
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
  ...extra,
});

const entry = (
  id: string,
  f: FoodDto,
  grams: number,
  measure?: [EntryDto['measureKey'], number],
) => ({
  id,
  mealId: 'lunch',
  food: f,
  grams,
  measureKey: measure?.[0] ?? null,
  measureAmount: measure?.[1] ?? null,
  nutrients: {
    kcal: (f.kcal * grams) / 100,
    protein: (f.protein * grams) / 100,
    fat: (f.fat * grams) / 100,
    carbs: (f.carbs * grams) / 100,
  },
});

const entries = [
  entry('1', food('Плов'), 300, ['portion', 1]),
  entry('2', food('Манты', { kcal: 211, protein: 10, fat: 11, carbs: 18 }), 180, ['piece', 4]),
  entry('3', food('Хлеб белый', { type: 'product', kcal: 266, protein: 8, fat: 3, carbs: 51 }), 50),
];
const total = entries.reduce(
  (s, e) => ({
    kcal: s.kcal + e.nutrients.kcal,
    protein: s.protein + e.nutrients.protein,
    fat: s.fat + e.nutrients.fat,
    carbs: s.carbs + e.nutrients.carbs,
  }),
  { kcal: 0, protein: 0, fat: 0, carbs: 0 },
);
const lunch: DayMealDto = {
  id: 'lunch',
  key: 'lunch',
  name: null,
  hidden: false,
  position: 1,
  entries,
  total,
};

const meta = {
  title: 'widgets/MealCard',
  component: MealCard,
  decorators: [
    (Story) => (
      <QueryClientProvider client={new QueryClient()}>
        <div style={{ maxWidth: 420 }}>
          <Story />
        </div>
      </QueryClientProvider>
    ),
  ],
  args: { date: '2026-10-22', meals: [lunch], repeatable: false, onAdd: () => undefined },
} satisfies Meta<typeof MealCard>;
export default meta;
type Story = StoryObj<typeof meta>;

export const WithEntries: Story = { args: { meal: lunch } };

/** Yesterday had something here: one tap repeats it. */
export const Empty: Story = {
  args: {
    meal: {
      ...lunch,
      key: 'breakfast',
      entries: [],
      total: { kcal: 0, protein: 0, fat: 0, carbs: 0 },
    },
    repeatable: true,
  },
};

/** A renamed meal shows its own name. */
export const Renamed: Story = { args: { meal: { ...lunch, name: 'Обед после тренировки' } } };
