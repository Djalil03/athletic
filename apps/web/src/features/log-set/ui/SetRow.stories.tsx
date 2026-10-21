import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import type { SetEntry } from '@/entities/workout';
import { SetRow } from './SetRow';

const meta = {
  title: 'features/SetRow',
  component: SetRow,
  args: {
    index: 0,
    set: { load: '21,25', reps: 5, done: false },
    phase: 'intensification',
    onChange: () => undefined,
  },
  decorators: [
    (Story) => <ol className="m-0 flex max-w-md list-none flex-col gap-2 p-0">{Story()}</ol>,
  ],
} satisfies Meta<typeof SetRow>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Tap the disc, change the reps and the weight. */
export const Interactive: Story = {
  render: function Render(args) {
    const [sets, setSets] = useState<SetEntry[]>([
      { load: '21,25', reps: 5, done: true },
      { load: '21,25', reps: 5, done: true },
      { load: '21,25', reps: 4, done: false },
    ]);
    return (
      <>
        {sets.map((s, i) => (
          <SetRow
            key={i}
            {...args}
            index={i}
            set={s}
            onChange={(update) => setSets((all) => all.map((x, j) => (j === i ? update(x) : x)))}
          />
        ))}
      </>
    );
  },
};

export const Done: Story = { args: { set: { load: '21,25', reps: 5, done: true } } };

/** The disc takes the week's phase colour. */
export const Deload: Story = {
  args: { phase: 'deload', set: { load: '12,5', reps: 6, done: true } },
};

/** Lighter than the plan: a quiet caption, not an error. */
export const BelowPlan: Story = {
  args: { planned: 25, set: { load: '22,5', reps: 6, done: false } },
};

/** Just lowered from the hint: the weight drops into place. */
export const Lowered: Story = {
  args: { planned: 25, lowered: true, set: { load: '22,5', reps: 6, done: false } },
};

/** Correcting a saved workout (task 022): no disc, every set was done; the rest stays under it. */
export const Correcting: Story = {
  args: { checkable: false, hint: 'отдых 2:10', set: { load: '21,25', reps: 5, done: true } },
};
