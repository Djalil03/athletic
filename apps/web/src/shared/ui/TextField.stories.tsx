import type { Meta, StoryObj } from '@storybook/react-vite';
import { TextField } from './TextField';

const meta = {
  title: 'shared/TextField',
  component: TextField,
  decorators: [(Story) => <div className="max-w-sm">{Story()}</div>],
  args: { label: 'Email', placeholder: 'you@example.com' },
} satisfies Meta<typeof TextField>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const WithHintAndUnit: Story = {
  args: {
    label: 'Вес тела',
    hint: 'Нужен для турника и брусьев',
    suffix: 'кг',
    numeric: true,
    defaultValue: '80',
  },
};

export const WithError: Story = {
  args: { defaultValue: 'djalil@', error: 'Проверьте адрес — в нём нет домена' },
};

export const Disabled: Story = { args: { disabled: true, defaultValue: 'djalil@example.com' } };
