import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { Stepper } from './Stepper';

const meta = {
  title: 'shared/Stepper',
  component: Stepper,
  args: {
    value: 6,
    onChange: () => undefined,
    label: 'Подход 1, повторения',
    decreaseLabel: 'Меньше повторений',
    increaseLabel: 'Больше повторений',
  },
} satisfies Meta<typeof Stepper>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Interactive: Story = {
  render: function Render(args) {
    const [value, setValue] = useState(args.value);
    return <Stepper {...args} value={value} onChange={setValue} />;
  },
};

export const AtMinimum: Story = { args: { value: 0, min: 0 } };

export const AtMaximum: Story = { args: { value: 20, max: 20 } };
