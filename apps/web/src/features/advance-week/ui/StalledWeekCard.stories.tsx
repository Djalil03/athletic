import type { Meta, StoryObj } from '@storybook/react-vite';
import { StalledWeekCard } from './StalledWeekCard';

const meta = {
  title: 'features/StalledWeekCard',
  component: StalledWeekCard,
  args: { days: 11, onAdvance: () => undefined, onLater: () => undefined },
  decorators: [(Story) => <div className="max-w-xl">{Story()}</div>],
} satisfies Meta<typeof StalledWeekCard>;
export default meta;
type Story = StoryObj<typeof meta>;

/** 11 days since the week's first workout. */
export const ElevenDays: Story = {};

/** The plural forms: 21 day / 22 days in Russian. */
export const TwentyOne: Story = { args: { days: 21 } };
