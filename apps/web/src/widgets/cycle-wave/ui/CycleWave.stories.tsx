import type { Meta, StoryObj } from '@storybook/react-vite';
import { cycleOutline, type ProgressionRule } from '@athletic/core';
import { CycleWave } from './CycleWave';

// The streetlifting rules, outlined by core like the API does.
const strength: ProgressionRule = {
  type: 'repWave',
  sets: 3,
  weeks: [{ reps: [6, 8] }, { reps: [4, 5] }, { reps: [2, 3] }, { deload: true, percent: 0.6 }],
};
const volume: ProgressionRule = {
  type: 'blockStep',
  sets: 5,
  repsByBlock: [10, 9, 8],
  intensity: 0.89,
};

const meta = {
  title: 'widgets/CycleWave',
  component: CycleWave,
  args: {
    weeks: cycleOutline(strength, 4, 3),
    weeksPerBlock: 4,
    label: 'Волна цикла: 12 недель',
  },
  decorators: [(Story) => <div className="max-w-[560px] bg-surface p-4">{Story()}</div>],
} satisfies Meta<typeof CycleWave>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Today: block 1, week 2 — done weeks half-lit, the current one lit with a dot. */
export const CurrentWeek: Story = { args: { current: 1 } };

/** Later in the cycle. */
export const ThirdBlock: Story = { args: { current: 9 } };

/** A programme card: no current week. */
export const Programme: Story = {};

/** The volume variant: the phase changes by block. */
export const Volume: Story = { args: { weeks: cycleOutline(volume, 4, 3), current: 4 } };
