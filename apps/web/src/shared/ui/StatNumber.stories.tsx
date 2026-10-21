import type { Meta, StoryObj } from '@storybook/react-vite';
import { StatNumber } from './StatNumber';

const meta = {
  title: 'shared/StatNumber',
  component: StatNumber,
  args: { label: '1ПМ, турник', value: '133,6', unit: 'кг' },
} satisfies Meta<typeof StatNumber>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Examples: Story = {
  render: () => (
    <div className="flex flex-wrap items-end gap-10">
      <StatNumber label="Отягощение" value="+15" unit="кг" size="xl" tone="accumulation" />
      <StatNumber
        label="1ПМ, турник"
        value="133,6"
        unit="кг"
        delta={{ value: '+2,6 кг', direction: 'up', label: 'за месяц' }}
      />
      <StatNumber
        label="Вес тела"
        value="79,5"
        unit="кг"
        delta={{ value: '−0,5', direction: 'down' }}
      />
      <StatNumber label="1ПМ, брусья" value="140,8" unit="кг" tone="accent" />
      <StatNumber
        label="Без изменений"
        value="80"
        unit="кг"
        delta={{ value: '0', direction: 'flat' }}
      />
    </div>
  ),
};
