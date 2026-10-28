import type { Meta, StoryObj } from '@storybook/react-vite';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { getGetWaterQueryKey, type WaterDto } from '@/shared/api';
import { WaterCard } from './WaterCard';

const DATE = '2026-10-28';
/** The day's water in the cache, so the story needs no API. */
const withWater = (water: Omit<WaterDto, 'date'>) => {
  const qc = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity, retry: false } },
  });
  qc.setQueryData(getGetWaterQueryKey(DATE), { date: DATE, ...water });
  return qc;
};

const meta = {
  title: 'widgets/WaterCard',
  component: WaterCard,
  args: { date: DATE },
  decorators: [(Story) => <div className="max-w-md">{Story()}</div>],
} satisfies Meta<typeof WaterCard>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Three glasses of 2,75 l (80 kg). */
export const ThreeGlasses: Story = {
  decorators: [
    (Story) => (
      <QueryClientProvider client={withWater({ glasses: 3, glassMl: 250, goalMl: 2750 })}>
        {Story()}
      </QueryClientProvider>
    ),
  ],
};

/** A goal of 4 l: 16 glasses, the goal reached. */
export const BigGoal: Story = {
  decorators: [
    (Story) => (
      <QueryClientProvider client={withWater({ glasses: 16, glassMl: 250, goalMl: 4000 })}>
        {Story()}
      </QueryClientProvider>
    ),
  ],
};
