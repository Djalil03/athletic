import type { Meta, StoryObj } from '@storybook/react-vite';
import { OneRepMaxGauge } from './OneRepMaxGauge';

const meta = {
  title: 'entities/OneRepMaxGauge',
  component: OneRepMaxGauge,
  args: { value: 136.3, previous: 133.6, unit: 'кг', label: '1ПМ, турник' },
} satisfies Meta<typeof OneRepMaxGauge>;
export default meta;
type Story = StoryObj<typeof meta>;

/** The 1RM grew: the arc sweeps from the old value, the number counts up. */
export const Grew: Story = {};

/** A missed session: the 1RM went down. */
export const Dropped: Story = { args: { value: 128.4, previous: 133.6 } };

/** No change: no delta pill. */
export const Unchanged: Story = { args: { value: 133.6, previous: 133.6 } };

/** First session: no previous value, the arc grows from zero. */
export const FirstSession: Story = { args: { previous: undefined } };

/** Without motion (also what prefers-reduced-motion shows). */
export const Still: Story = { args: { animate: false } };
