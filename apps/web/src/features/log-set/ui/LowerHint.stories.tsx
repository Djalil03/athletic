import type { Meta, StoryObj } from '@storybook/react-vite';
import { LowerHint } from './LowerHint';

const meta = {
  title: 'features/LowerHint',
  component: LowerHint,
  args: { kg: '+22,5', onLower: () => undefined, onDismiss: () => undefined },
  decorators: [(Story) => <div className="max-w-md">{Story()}</div>],
} satisfies Meta<typeof LowerHint>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Pull-ups: the added weight of the same week of the last block. */
export const AddedWeight: Story = {};

/** A barbell lift without a last block: the plan −5 %. */
export const Barbell: Story = { args: { kg: '95' } };
