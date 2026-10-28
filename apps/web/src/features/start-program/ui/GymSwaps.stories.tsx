import { gymSwaps } from '@athletic/core';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import type { ExerciseDto } from '@/shared/api';
import { GymSwaps } from './GymSwaps';

const ex = (id: string, name: string, equipment: string[]): ExerciseDto => ({
  id,
  slug: id,
  name,
  technique: null,
  equipment,
  primaryMuscles: [],
  secondaryMuscles: [],
  movements: [],
  bodyweightLoaded: false,
  repTolerance: 1,
  mechanic: null,
});

/** «Сила 5×5» in a gym with dumbbells, kettlebells and a bar, no barbell. */
const SWAPS = gymSwaps(
  [
    {
      slotId: 'squat',
      exercise: ex('back-squat', 'Приседания со штангой', ['barbell', 'rack']),
      alternatives: [
        ex('leg-press', 'Жим ногами в тренажёре', ['machine']),
        ex('goblet-squat', 'Гоблет-присед с гирей', ['kettlebell']),
      ],
    },
    {
      slotId: 'bench',
      exercise: ex('bench-press', 'Жим штанги лёжа', ['barbell', 'bench']),
      alternatives: [ex('pushups', 'Отжимания от пола', ['body-only'])],
    },
    {
      slotId: 'deadlift',
      exercise: ex('barbell-deadlift', 'Становая тяга', ['barbell']),
      alternatives: [ex('smith-machine-stiff-legged-deadlift', 'Тяга в Смите', ['machine'])],
    },
  ],
  ['dumbbells', 'kettlebell', 'pull-up-bar'],
);

const meta = {
  title: 'features/GymSwaps',
  component: GymSwaps,
  args: { swaps: SWAPS, chosen: {}, onChange: () => undefined },
  decorators: [(Story) => <div className="max-w-xl">{Story()}</div>],
  render: function Render(args) {
    const [chosen, setChosen] = useState(args.chosen);
    return <GymSwaps {...args} chosen={chosen} onChange={setChosen} />;
  },
} satisfies Meta<typeof GymSwaps>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Nothing taken yet; the deadlift has no swap the gym has. */
export const Offered: Story = {};

/** The squat swapped for the goblet squat. */
export const Taken: Story = { args: { chosen: { squat: 'goblet-squat' } } };
