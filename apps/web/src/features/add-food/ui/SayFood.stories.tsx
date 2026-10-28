import type { Meta, StoryObj } from '@storybook/react-vite';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { getListFrequentFoodsQueryKey } from '@/shared/api';
import { SayFood } from './SayFood';

/** No «Частое» yet: the examples are the defaults. */
const client = () => {
  const qc = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity, retry: false } },
  });
  qc.setQueryData(getListFrequentFoodsQueryKey({ mealId: 'breakfast' }), []);
  return qc;
};

const meta = {
  title: 'features/SayFood',
  component: SayFood,
  args: {
    mealId: 'breakfast',
    mealTitle: 'Завтрак',
    date: '2026-10-28',
    onCreate: () => undefined,
    onDone: () => undefined,
  },
  decorators: [
    (Story) => (
      <QueryClientProvider client={client()}>
        <div className="max-w-md">{Story()}</div>
      </QueryClientProvider>
    ),
  ],
} satisfies Meta<typeof SayFood>;
export default meta;
type Story = StoryObj<typeof meta>;

/** The phrase to type, the examples under it; «Посчитать» asks the API. */
export const Empty: Story = {};
