import type { Meta, StoryObj } from '@storybook/react-vite';
import type { FoodDto } from '@/shared/api';
import { FoodAmount } from './FoodAmount';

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

const meta = {
  title: 'features/add-food/FoodAmount',
  component: FoodAmount,
  decorators: [
    (Story) => (
      <div style={{ maxWidth: 420 }}>
        <Story />
      </div>
    ),
  ],
  args: { food: plov, mealTitle: 'Обед', onAdd: () => undefined, pending: false },
} satisfies Meta<typeof FoodAmount>;
export default meta;
type Story = StoryObj<typeof meta>;

/** One portion by default: «= 300 г · 579 ккал». */
export const ByPortion: Story = {};

/** Several measures: a piece or a portion. */
export const SeveralMeasures: Story = {
  args: {
    food: {
      ...plov,
      name: 'Манты',
      kcal: 211,
      protein: 10,
      fat: 11,
      carbs: 18,
      measures: [
        { key: 'piece', grams: 45 },
        { key: 'portion', grams: 250 },
      ],
    },
  },
};

/** No measures: grams with the quick 50 / 100 / 150 / 200. */
export const GramsOnly: Story = {
  args: {
    food: {
      ...plov,
      type: 'product',
      name: 'Творог 5 %',
      measures: [],
      kcal: 121,
      protein: 17.2,
      fat: 5,
      carbs: 1.8,
    },
  },
};

/** Over 3 kg: «Точно 3 500 г?». */
export const ConfirmLarge: Story = { args: { confirmGrams: 3500 } };
