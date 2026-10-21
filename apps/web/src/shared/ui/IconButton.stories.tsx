import type { Meta, StoryObj } from '@storybook/react-vite';
import { Minus, Plus, X } from 'lucide-react';
import { IconButton } from './IconButton';

const meta = {
  title: 'shared/IconButton',
  component: IconButton,
  args: { 'aria-label': 'Закрыть', children: <X size={20} strokeWidth={2.4} aria-hidden /> },
} satisfies Meta<typeof IconButton>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Variants: Story = {
  render: (args) => (
    <div className="flex gap-3">
      <IconButton {...args} variant="ghost" />
      <IconButton {...args} variant="secondary" />
      <IconButton {...args} variant="raised" aria-label="Меньше">
        <Minus size={18} strokeWidth={2.4} aria-hidden />
      </IconButton>
      <IconButton {...args} variant="raised" aria-label="Больше" disabled>
        <Plus size={18} strokeWidth={2.4} aria-hidden />
      </IconButton>
    </div>
  ),
};
