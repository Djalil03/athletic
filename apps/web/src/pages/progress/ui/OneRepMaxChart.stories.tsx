import type { Meta, StoryObj } from '@storybook/react-vite';
import type { OneRepMaxPointDto } from '@/shared/api';
import { OneRepMaxChart } from './OneRepMaxChart';

const PHASES = ['accumulation', 'intensification', 'realization', 'deload'] as const;
const READINESS = ['green', 'green', 'orange', 'green', 'red'] as const;

/** A made-up history: two sessions a week, +2 % when done, a miss now and then, deloads flat. */
function history(n: number): OneRepMaxPointDto[] {
  const start = Date.UTC(2026, 0, 5);
  let value = 120;
  return Array.from({ length: n }, (_, i) => {
    const week = Math.floor(i / 2);
    const phase = PHASES[week % 4];
    const miss = i % 11 === 7;
    if (i > 0 && phase !== 'deload') value = Math.round(value * (miss ? 0.96 : 1.012) * 10) / 10;
    return {
      date: new Date(start + (week * 7 + (i % 2) * 3) * 86_400_000).toISOString().slice(0, 10),
      value,
      source: i === 0 ? 'initial' : 'workout',
      readiness: i === 0 ? null : READINESS[i % READINESS.length],
      outcome: i === 0 ? null : miss ? 'miss' : 'complete',
      block: i === 0 ? null : Math.floor(week / 4),
      week: i === 0 ? null : week % 4,
      phase: i === 0 ? null : phase,
    };
  });
}

const meta = {
  title: 'pages/progress/OneRepMaxChart',
  component: OneRepMaxChart,
  args: { points: history(16), name: 'Подтягивания с отягощением' },
  decorators: [
    (Story) => <div className="max-w-[560px] rounded-xl bg-surface-raised p-4">{Story()}</div>,
  ],
} satisfies Meta<typeof OneRepMaxChart>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Two months: phase bands, readiness points, a miss below the line. */
export const TwoMonths: Story = {};

/** Only the starting value: the point sits in the middle, the axes still read. */
export const OnePoint: Story = { args: { points: history(1) } };

/** Two years of sessions: thin points, month labels with the year. */
export const TwoHundredPoints: Story = { args: { points: history(200) } };

/** At phone width. */
export const Phone: Story = {
  decorators: [(Story) => <div className="w-[340px]">{Story()}</div>],
};
