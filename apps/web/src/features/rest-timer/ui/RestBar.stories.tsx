import type { Meta, StoryObj } from '@storybook/react-vite';
import { RestBar } from './RestBar';

const meta = {
  title: 'features/RestBar',
  component: RestBar,
  args: { since: Date.now() - 93_000, target: 120, next: null, onHide: () => undefined },
  decorators: [(Story) => <div className="max-w-md">{Story()}</div>],
} satisfies Meta<typeof RestBar>;
export default meta;
type Story = StoryObj<typeof meta>;

/** 1:33 of 2:00: the bar fills to the target. */
export const Resting: Story = {};

/** At the target: the ready colour. */
export const Ready: Story = { args: { since: Date.now() - 125_000 } };

/** The next set is another exercise's. */
export const NextExercise: Story = { args: { next: 'Жим штанги лёжа' } };
