import { DndContext } from '@dnd-kit/core';
import { SortableContext } from '@dnd-kit/sortable';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import type { NotebookExercise } from '@/entities/workout';
import type { ExerciseDto, PlannedExerciseDto } from '@/shared/api';
import { NotebookExerciseCard } from './NotebookExerciseCard';

const PULL: ExerciseDto = {
  id: 'pull',
  slug: 'weighted-pull-up',
  name: 'Подтягивания с отягощением',
  equipment: [],
  primaryMuscles: [],
  secondaryMuscles: [],
  movements: [],
  bodyweightLoaded: true,
  repTolerance: 1,
  mechanic: null,
};
const planned: PlannedExerciseDto = {
  sessionExerciseId: 'slot-pull',
  source: 'template',
  exercise: PULL,
  alternatives: [],
  role: 'main',
  sets: 3,
  repsMin: 6,
  repsMax: 8,
  deload: false,
  needsOneRepMax: false,
  prescribedLoad: 25,
  totalLoad: 105,
  percent: 0.72,
  belowBodyweight: false,
  oneRepMax: 130,
  previousLoad: 22.5,
  lastTime: null,
  restTarget: 120,
  autoWarmup: null,
  bestOneRepMaxBefore: null,
};
const item = (patch: Partial<NotebookExercise> = {}): NotebookExercise => ({
  key: 'pull',
  slotId: 'slot-pull',
  exercise: PULL,
  removed: false,
  lastTime: { performedOn: '2026-10-14', sets: [{ load: 22.5, reps: 7, restSeconds: 150 }] },
  sets: [0, 1, 2].map(() => ({ load: '25', reps: 6, done: false, restSeconds: null })),
  ...patch,
});
const noop = () => undefined;

const meta = {
  title: 'widgets/NotebookExerciseCard',
  component: NotebookExerciseCard,
  args: {
    item: item(),
    planned,
    phase: 'accumulation',
    isFirst: true,
    isLast: false,
    current: true,
    expanded: true,
    record: null,
    restTarget: 120,
    onToggleExpanded: noop,
    onTick: noop,
    onTickWarmup: noop,
    onTickAll: noop,
    onEdit: noop,
    onLower: noop,
    actions: {
      onReplace: noop,
      onRemove: noop,
      onAddSet: noop,
      onRemoveLastSet: noop,
      onMove: noop,
      onRestTarget: noop,
      warmup: null,
    },
    onRestore: noop,
    onInfo: noop,
  },
  decorators: [
    (Story) => (
      <DndContext>
        <SortableContext items={['pull']}>
          <ol className="m-0 max-w-xl list-none p-0">{Story()}</ol>
        </SortableContext>
      </DndContext>
    ),
  ],
  render: function Render(args) {
    const [value, setValue] = useState(args.item);
    return (
      <NotebookExerciseCard
        {...args}
        item={value}
        onTick={(i) =>
          setValue((v) => ({
            ...v,
            sets: v.sets.map((s, j) => (j === i ? { ...s, done: !s.done } : s)),
          }))
        }
        onTickAll={() =>
          setValue((v) => ({ ...v, sets: v.sets.map((s) => ({ ...s, done: true })) }))
        }
      />
    );
  },
} satisfies Meta<typeof NotebookExerciseCard>;
export default meta;
type Story = StoryObj<typeof meta>;

/** The current exercise, open: the plan, last time by each set; tick the discs. */
export const ToPlan: Story = {};

/** Two sets done, one of them a record. */
export const Record: Story = {
  args: {
    item: item({
      sets: [
        { load: '25', reps: 7, done: true, restSeconds: null },
        { load: '25', reps: 6, done: true, restSeconds: 140 },
        { load: '25', reps: 6, done: false, restSeconds: null },
      ],
    }),
    // Above the best estimate: the badge.
    record: 33.5,
  },
};

/** An exercise added during the workout: no plan, last time is the guide. */
export const Added: Story = {
  args: {
    planned: null,
    item: item({
      slotId: null,
      sets: [0, 1, 2].map(() => ({ load: '', reps: 0, done: false, restSeconds: null })),
    }),
  },
};

/** Not the current one: closed, «в прошлый раз …» and «Всё по плану». */
export const Closed: Story = { args: { current: false, expanded: false } };

/** Done: folded into its line. */
export const Done: Story = {
  args: {
    current: false,
    expanded: false,
    item: item({
      sets: [0, 1, 2].map(() => ({ load: '25', reps: 7, done: true, restSeconds: null })),
    }),
  },
};

/** A squat-like first lift: its warm-up rows over the work, paler. */
export const WithWarmup: Story = {
  args: {
    item: item({
      warmup: [
        { load: '0', reps: 5, percent: 0, done: true },
        { load: '12,5', reps: 3, percent: 50, done: false },
      ],
    }),
  },
};

/** Left out: a line with "Вернуть". */
export const Removed: Story = { args: { item: item({ removed: true }) } };
