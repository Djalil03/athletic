import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { Select } from './Select';

const options = [
  { value: 'back-squat', label: 'Приседания со штангой' },
  { value: 'leg-press', label: 'Жим ногами в тренажёре' },
  { value: 'bulgarian-split-squat', label: 'Присед на одной ноге с отягощением' },
];

const meta = {
  title: 'shared/Select',
  component: Select<string>,
  decorators: [(Story) => <div className="max-w-sm">{Story()}</div>],
  args: { label: 'Заменить на', value: 'back-squat', onChange: () => undefined, options },
} satisfies Meta<typeof Select<string>>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: function Render(args) {
    const [value, setValue] = useState(args.value);
    return <Select {...args} value={value} onChange={setValue} />;
  },
};

export const WithError: Story = { args: { error: 'Выберите упражнение' } };
