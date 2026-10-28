import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import type { NotebookExercise } from '@/entities/workout';
import type { ExerciseDto, PlannedExerciseDto } from '@/shared/api';
import { IconButton } from '@/shared/ui';
import { FocusView } from './FocusView';

const exercise = (id: string, name: string): ExerciseDto => ({
  id,
  slug: id,
  name,
  equipment: ['barbell', 'rack'],
  primaryMuscles: ['quads'],
  secondaryMuscles: [],
  movements: ['squat'],
  bodyweightLoaded: false,
  repTolerance: 1,
  mechanic: 'compound',
});
const SQUAT = exercise('squat', 'Присед со штангой');
const BENCH = exercise('bench', 'Жим штанги лёжа');
const plan = (e: ExerciseDto, load: number): PlannedExerciseDto => ({
  sessionExerciseId: `slot-${e.id}`,
  source: 'template',
  exercise: e,
  alternatives: [],
  role: 'main',
  sets: 3,
  repsMin: 8,
  repsMax: 12,
  deload: false,
  needsOneRepMax: false,
  prescribedLoad: load,
  totalLoad: load,
  percent: null,
  belowBodyweight: false,
  oneRepMax: null,
  previousLoad: null,
  lastTime: null,
  weightRule: 'double',
  pickWeight: null,
  pendingRollback: null,
  restTarget: 120,
  autoWarmup: null,
  bestOneRepMaxBefore: 70,
});
const item = (e: ExerciseDto, load: string, done: number): NotebookExercise => ({
  key: e.id,
  slotId: `slot-${e.id}`,
  exercise: e,
  removed: false,
  lastTime: { performedOn: '2026-10-21', sets: [{ load: 50, reps: 10, restSeconds: null }] },
  sets: [0, 1, 2].map((i) => ({ load, reps: 12, done: i < done, restSeconds: null })),
});
const noop = () => undefined;

const meta = {
  title: 'widgets/FocusView',
  component: FocusView,
  args: {
    item: item(SQUAT, '55', 1),
    planned: plan(SQUAT, 55),
    phase: 'accumulation',
    record: null,
    next: { item: item(BENCH, '40', 0), planned: plan(BENCH, 40) },
    onSteps: noop,
    onEdit: noop,
    onTickWarmup: noop,
    onTickAll: noop,
    onReplace: noop,
    onInfo: noop,
    onNext: noop,
    onPrev: noop,
    onGoNext: noop,
    menu: <IconButton aria-label="Действия: Присед со штангой">⋯</IconButton>,
  },
  decorators: [(Story) => <div className="max-w-md">{Story()}</div>],
} satisfies Meta<typeof FocusView>;
export default meta;
type Story = StoryObj<typeof meta>;

/** The second set of three: up on last time, «дальше: жим». Drag the numbers up and down. */
export const Interactive: Story = {
  render: function Render(args) {
    const [value, setValue] = useState(args.item);
    return (
      <FocusView
        {...args}
        item={value}
        onSteps={(index, field, steps) =>
          setValue((v) => ({
            ...v,
            sets: v.sets.map((s, i) =>
              i !== index
                ? s
                : field === 'reps'
                  ? { ...s, reps: Math.max(0, s.reps + steps) }
                  : { ...s, load: String(Math.max(0, Number(s.load) + steps * 5)) },
            ),
          }))
        }
      />
    );
  },
};

/** The warm-up before the work: two done, one to go. */
export const Warmup: Story = {
  args: {
    item: {
      ...item(SQUAT, '55', 0),
      warmup: [
        { load: '20', reps: 10, percent: 36, done: true },
        { load: '32,5', reps: 5, percent: 59, done: true },
        { load: '42,5', reps: 3, percent: 77, done: false },
      ],
    },
  },
};

/** A record on the way. */
export const Record: Story = { args: { record: 78.5 } };

/** The same as last time; the last exercise — nothing next. */
export const SameAsLastTime: Story = {
  args: {
    item: {
      ...item(SQUAT, '50', 0),
      sets: item(SQUAT, '50', 0).sets.map((s) => ({ ...s, reps: 10 })),
    },
    next: null,
  },
};
