import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { SegmentedControl } from './SegmentedControl';

const meta = {
  title: 'shared/SegmentedControl',
  component: SegmentedControl<string>,
  decorators: [(Story) => <div className="max-w-md">{Story()}</div>],
  args: {
    label: 'Вариант программы',
    value: 'strength',
    onChange: () => undefined,
    options: [
      { value: 'strength', label: 'Силовой', hint: '3 подхода, волна' },
      { value: 'volume', label: 'Объёмный', hint: '5+ подходов' },
    ],
  },
} satisfies Meta<typeof SegmentedControl<string>>;
export default meta;
type Story = StoryObj<typeof meta>;

export const WithHints: Story = {
  render: function Render(args) {
    const [value, setValue] = useState(args.value);
    return <SegmentedControl {...args} value={value} onChange={setValue} />;
  },
};

export const ThreeOptions: Story = {
  render: function Render() {
    const [value, setValue] = useState('author');
    return (
      <SegmentedControl
        label="Уровень"
        value={value}
        onChange={setValue}
        options={[
          { value: 'author', label: 'Авторские' },
          { value: 'base', label: 'Базовые' },
          { value: 'custom', label: 'Свои' },
        ]}
      />
    );
  },
};
