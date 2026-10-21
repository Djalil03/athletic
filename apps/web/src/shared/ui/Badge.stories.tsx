import type { Meta, StoryObj } from '@storybook/react-vite';
import { Badge } from './Badge';

const meta = {
  title: 'shared/Badge',
  component: Badge,
  args: { children: 'Накопление' },
} satisfies Meta<typeof Badge>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Tones: Story = {
  render: () => (
    <div className="flex flex-wrap gap-2">
      <Badge tone="accumulation">Накопление</Badge>
      <Badge tone="intensification">Интенсификация</Badge>
      <Badge tone="realization">Реализация</Badge>
      <Badge tone="deload">Разгрузка</Badge>
      <Badge tone="accent">Рекорд</Badge>
      <Badge>пауза 2 с</Badge>
    </div>
  ),
};
