import type { Meta, StoryObj } from '@storybook/react-vite';
import type { FoodDto } from '@/shared/api';
import { FoodCardSheet } from './FoodCardSheet';

const kefir: FoodDto = {
  id: 'kefir',
  type: 'product',
  source: 'off',
  name: 'Кефир 2,5 %',
  brand: 'Простоквашино',
  barcode: '4600605012345',
  kcal: 53,
  protein: 2.9,
  fat: 2.5,
  carbs: 4,
  measures: [{ key: 'pack', grams: 930 }],
  translationStatus: 'reviewed',
  own: false,
  recent: false,
  attribution: { name: 'Open Food Facts', license: 'ODbL', url: 'https://world.openfoodfacts.org' },
};

const meta = {
  title: 'features/add-food/FoodCardSheet',
  component: FoodCardSheet,
  args: { onClose: () => undefined, onChoose: () => undefined },
} satisfies Meta<typeof FoodCardSheet>;
export default meta;
type Story = StoryObj<typeof meta>;

/** From Open Food Facts: credited under its licence. */
export const OpenFoodFacts: Story = { args: { food: kefir } };

/** A dish of our own base, with a portion and a piece. */
export const OurDish: Story = {
  args: {
    food: {
      ...kefir,
      type: 'dish',
      source: 'athletic',
      name: 'Манты',
      brand: null,
      barcode: null,
      kcal: 211,
      protein: 10,
      fat: 11,
      carbs: 18,
      measures: [
        { key: 'piece', grams: 45 },
        { key: 'portion', grams: 250 },
      ],
      attribution: null,
    },
  },
};

/** «Моё блюдо» (056): what it is made of. */
export const MyDish: Story = {
  args: {
    food: {
      ...kefir,
      id: 'dish',
      type: 'dish',
      source: 'user',
      name: 'Картошка с курицей',
      brand: null,
      barcode: null,
      kcal: 112.4,
      protein: 13.9,
      fat: 1.8,
      carbs: 9.5,
      measures: [{ key: 'portion', grams: 350 }],
      own: true,
      attribution: null,
      ingredients: [
        { foodId: 'potato', name: 'Картофель отварной', grams: 200 },
        { foodId: 'chicken', name: 'Куриная грудка отварная', grams: 150 },
      ],
    },
  },
};

/** One's own «примерно» (058): a guess, with the way to correct it. */
export const Estimate: Story = {
  args: {
    onFix: () => undefined,
    food: {
      ...kefir,
      source: 'estimate',
      own: true,
      name: 'Опунция жареная',
      brand: null,
      barcode: null,
      kcal: 150,
      protein: 1,
      fat: 9,
      carbs: 15,
      measures: [],
      attribution: null,
    },
  },
};
