import type { Meta, StoryObj } from '@storybook/react-vite';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SaveMyWorkoutSheet } from './SaveMyWorkoutSheet';

const ex = (id: string, name: string, primaryMuscles: string[]) => ({ id, name, primaryMuscles });

const meta = {
  title: 'features/SaveMyWorkoutSheet',
  component: SaveMyWorkoutSheet,
  args: {
    open: true,
    onOpenChange: () => undefined,
    exercises: [
      { exercise: ex('row', 'Тяга штанги в наклоне', ['upper-back']), sets: 4 },
      { exercise: ex('pulldown', 'Тяга верхнего блока к груди', ['lats']), sets: 3 },
      { exercise: ex('curl', 'Подъём штанги на бицепс', ['biceps']), sets: 3 },
    ],
  },
  decorators: [
    (Story) => <QueryClientProvider client={new QueryClient()}>{Story()}</QueryClientProvider>,
  ],
} satisfies Meta<typeof SaveMyWorkoutSheet>;
export default meta;
type Story = StoryObj<typeof meta>;

/** From the free notebook's «⋯»: the range for every exercise. */
export const FromTheNotebook: Story = {};

/** After a logged free workout: the server copies its sets. */
export const AfterLogging: Story = {
  args: {
    fromWorkoutId: 'w1',
    exercises: [
      { exercise: ex('row', 'Тяга штанги в наклоне', ['upper-back']), sets: null },
      { exercise: ex('curl', 'Подъём штанги на бицепс', ['biceps']), sets: null },
    ],
  },
};
