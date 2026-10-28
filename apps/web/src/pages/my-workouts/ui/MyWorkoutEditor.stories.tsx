import type { Meta, StoryObj } from '@storybook/react-vite';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';
import type { ExerciseDto } from '@/shared/api';
import { MyWorkoutEditor, type EditedWorkout } from './MyWorkoutEditor';

const ex = (id: string, name: string): ExerciseDto => ({
  id,
  slug: id,
  name,
  technique: null,
  equipment: [],
  primaryMuscles: [],
  secondaryMuscles: [],
  movements: [],
  bodyweightLoaded: false,
  repTolerance: 1,
  mechanic: null,
});

const BACK: EditedWorkout = {
  name: '22 окт. · Верх спины и бицепс',
  exercises: [
    { id: 's1', exercise: ex('row', 'Тяга штанги в наклоне'), sets: 4, repsMin: 6, repsMax: 10 },
    {
      id: 's2',
      exercise: ex('pulldown', 'Тяга верхнего блока к груди'),
      sets: 3,
      repsMin: 8,
      repsMax: 12,
    },
    {
      id: 's3',
      exercise: ex('curl', 'Подъём штанги на бицепс'),
      sets: 3,
      repsMin: 10,
      repsMax: 15,
    },
  ],
};

const meta = {
  title: 'pages/MyWorkoutEditor',
  component: MyWorkoutEditor,
  args: { value: BACK, onChange: () => undefined, errors: {} },
  decorators: [
    (Story) => (
      <QueryClientProvider client={new QueryClient()}>
        <div className="max-w-xl">{Story()}</div>
      </QueryClientProvider>
    ),
  ],
  render: function Render(args) {
    const [value, setValue] = useState(args.value);
    return <MyWorkoutEditor {...args} value={value} onChange={setValue} />;
  },
} satisfies Meta<typeof MyWorkoutEditor>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Saved from a free workout, the range already changed on the row. */
export const Saved: Story = {};

/** The API's errors at the fields. */
export const WithErrors: Story = {
  args: {
    value: { ...BACK, name: '' },
    errors: { name: 'required', 'exercises.2.repsMax': 'reps_out_of_range' },
  },
};
