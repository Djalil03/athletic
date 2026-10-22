import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { Button } from './Button';
import { Sheet } from './Sheet';

const meta = {
  title: 'shared/Sheet',
  component: Sheet,
  args: {
    open: false,
    onOpenChange: () => undefined,
    title: 'Изменения не сохранены',
    description: 'Если уйти сейчас, правки пропадут.',
    closeLabel: 'Закрыть',
    children: null,
  },
} satisfies Meta<typeof Sheet>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Interactive: Story = {
  render: function Render(args) {
    const [open, setOpen] = useState(false);
    return (
      <>
        <Button variant="primary" onClick={() => setOpen(true)}>
          Открыть
        </Button>
        <Sheet
          {...args}
          open={open}
          onOpenChange={setOpen}
          footer={
            <div className="flex justify-end gap-2">
              <Button onClick={() => setOpen(false)}>Остаться</Button>
              <Button variant="primary" onClick={() => setOpen(false)}>
                Уйти без сохранения
              </Button>
            </div>
          }
        >
          <p className="body m-0 text-ink-muted">
            Лист снизу на телефоне, диалог по центру на десктопе.
          </p>
        </Sheet>
      </>
    );
  },
};

export const Open: Story = {
  args: {
    open: true,
    children: <p className="body m-0 text-ink-muted">Открыт сразу — чтобы проверить вид.</p>,
  },
};

/** The whole screen on phones, a large dialog from 640px (the exercise picker, task 026). */
export const Full: Story = {
  args: {
    open: true,
    size: 'full',
    children: <p className="body m-0 text-ink-muted">На всю высоту — для длинных списков.</p>,
  },
};
