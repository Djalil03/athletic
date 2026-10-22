import type { Meta, StoryObj } from '@storybook/react-vite';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RollbackHint } from './RollbackHint';

const meta = {
  title: 'features/RollbackHint',
  component: RollbackHint,
  args: { slotId: 'slot-bench', kg: '35', repsMin: 8, rule: 'double', onDecided: () => undefined },
  decorators: [
    (Story) => (
      <QueryClientProvider client={new QueryClient()}>
        <div className="max-w-md">{Story()}</div>
      </QueryClientProvider>
    ),
  ],
} satisfies Meta<typeof RollbackHint>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Double progression: two sessions below the range offer −10 %. */
export const Double: Story = {};

/** Linear (5×5): three misses in a row. */
export const Linear: Story = { args: { rule: 'linear', repsMin: 5, kg: '90' } };

/** Weighted pull-ups: the added weight. */
export const AddedWeight: Story = { args: { kg: '+15', repsMin: 6 } };
