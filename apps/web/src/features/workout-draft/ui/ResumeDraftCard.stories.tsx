import type { Meta, StoryObj } from '@storybook/react-vite';
import { ResumeDraftCard } from './ResumeDraftCard';

const meta = {
  title: 'features/ResumeDraftCard',
  component: ResumeDraftCard,
  args: { onContinue: () => undefined, onRestart: () => undefined },
  decorators: [(Story) => <div className="max-w-xl">{Story()}</div>],
} satisfies Meta<typeof ResumeDraftCard>;
export default meta;

/** A workout left halfway: the ticks were kept on this device. */
export const Default: StoryObj<typeof meta> = {};
