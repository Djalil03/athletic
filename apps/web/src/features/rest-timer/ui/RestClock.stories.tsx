import type { Meta, StoryObj } from '@storybook/react-vite';
import { RestClock } from './RestClock';

const meta = {
  title: 'features/RestClock',
  component: RestClock,
  args: { since: Date.now() - 102_000 },
} satisfies Meta<typeof RestClock>;
export default meta;
type Story = StoryObj<typeof meta>;

/** 1:42 since the last ticked set, counting up. */
export const Running: Story = {};

/** Just ticked. */
export const JustStarted: Story = { args: { since: Date.now() } };
