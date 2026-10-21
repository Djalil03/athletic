import type { Meta, StoryObj } from '@storybook/react-vite';
import { Card } from './Card';

const meta = { title: 'shared/Card', component: Card } satisfies Meta<typeof Card>;
export default meta;
type Story = StoryObj<typeof meta>;

const body = (title: string, text: string) => (
  <>
    <p className="heading m-0">{title}</p>
    <p className="body-sm m-0 mt-1 text-ink-muted">{text}</p>
  </>
);

export const Tones: Story = {
  render: () => (
    <div className="grid gap-6 sm:grid-cols-3">
      <Card tone="flat">{body('Flat', 'Карточка на фоне страницы')}</Card>
      <Card tone="raised">{body('Raised', 'Активное упражнение')}</Card>
      {/* Something behind the glass so the blur shows. */}
      <div className="rounded-xl bg-[linear-gradient(120deg,var(--phase-accumulation),var(--accent))] p-2">
        <Card tone="glass">{body('Glass', 'Панель поверх контента')}</Card>
      </div>
    </div>
  ),
};
