import type { Meta, StoryObj } from '@storybook/react-vite';
import { Button } from './Button';
import { toast, Toaster } from './toast';

const meta = { title: 'shared/Toast', component: Toaster } satisfies Meta<typeof Toaster>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Notices: Story = {
  render: () => (
    <div className="flex gap-3">
      <Button variant="primary" onClick={() => toast('Сохранено')}>
        Сохранено
      </Button>
      <Button onClick={() => toast('Нет связи — изменения не отправлены', 'error')}>
        Ошибка сети
      </Button>
      <Toaster />
    </div>
  ),
};
