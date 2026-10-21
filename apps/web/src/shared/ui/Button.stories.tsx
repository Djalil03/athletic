import type { Meta, StoryObj } from '@storybook/react-vite';
import { Button } from './Button';

const meta = {
  title: 'shared/Button',
  component: Button,
  args: { children: 'Записать тренировку' },
} satisfies Meta<typeof Button>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Variants: Story = {
  render: (args) => (
    <div className="flex flex-wrap items-center gap-3">
      <Button {...args} variant="primary" />
      <Button {...args} variant="secondary">
        Заменить
      </Button>
      <Button {...args} variant="ghost">
        Пропустить
      </Button>
      <Button {...args} variant="accent">
        Новый рекорд — поделиться
      </Button>
    </div>
  ),
};

export const Sizes: Story = {
  render: (args) => (
    <div className="flex flex-wrap items-center gap-3">
      <Button {...args} variant="primary" size="md" />
      <Button {...args} variant="primary" size="lg" />
    </div>
  ),
};

export const Block: Story = { args: { variant: 'primary', size: 'lg', block: true } };

export const Loading: Story = {
  args: { variant: 'primary', loading: true, loadingText: 'Сохраняю…' },
};

export const Disabled: Story = { args: { variant: 'primary', disabled: true } };

export const AsLink: Story = {
  args: {
    variant: 'secondary',
    asChild: true,
    children: <a href="#programs">Выбрать программу</a>,
  },
};
