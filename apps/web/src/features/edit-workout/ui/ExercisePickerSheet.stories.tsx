import type { Meta, StoryObj } from '@storybook/react-vite';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { getListExercisesQueryKey, type ExerciseDto } from '@/shared/api';
import { ExercisePickerSheet } from './ExercisePickerSheet';

const exercise = (id: string, name: string): ExerciseDto => ({
  id,
  slug: id,
  name,
  equipment: [],
  primaryMuscles: [],
  secondaryMuscles: [],
  movements: [],
  bodyweightLoaded: false,
  repTolerance: 1,
});
const catalog = [
  exercise('dip', 'Отжимания на брусьях с отягощением'),
  exercise('machine', 'Брусья в тренажёре'),
  exercise('bench', 'Жим лёжа'),
  exercise('push', 'Отжимания'),
];

/** The catalogue as the search would return it, without a server. */
const client = () => {
  const qc = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity, retry: false } },
  });
  qc.setQueryData(getListExercisesQueryKey(), { items: catalog, nextCursor: null });
  return qc;
};

const meta = {
  title: 'features/ExercisePickerSheet',
  component: ExercisePickerSheet,
  args: {
    open: true,
    onOpenChange: () => undefined,
    title: 'Заменить: Отжимания на брусьях с отягощением',
    alternatives: [catalog[1]],
    exclude: 'dip',
    onPick: () => undefined,
  },
  decorators: [(Story) => <QueryClientProvider client={client()}>{Story()}</QueryClientProvider>],
} satisfies Meta<typeof ExercisePickerSheet>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Replacing dips: the slot's alternatives first, then the catalogue. */
export const Replace: Story = {};

/** "+ упражнение": the catalogue only. */
export const Add: Story = { args: { title: '+ упражнение', alternatives: [], exclude: undefined } };
