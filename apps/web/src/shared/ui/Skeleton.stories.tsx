import type { Meta, StoryObj } from '@storybook/react-vite';
import { Skeleton } from './Skeleton';

const meta = {
  title: 'shared/Skeleton',
  component: Skeleton,
  args: { label: 'Загрузка', className: 'h-40 max-w-md' },
} satisfies Meta<typeof Skeleton>;
export default meta;
type Story = StoryObj<typeof meta>;

/** A card's place while it loads. */
export const Card: Story = {};

/** A line of text. */
export const Line: Story = { args: { className: 'h-5 w-48 rounded-md' } };
