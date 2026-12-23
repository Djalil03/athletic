import type { Meta, StoryObj } from '@storybook/react-vite';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { EditSetSheet } from './EditSetSheet';

const SQUAT = {
  name: 'Присед со штангой',
  equipment: ['barbell', 'rack'],
  movements: ['squat'],
  primaryMuscles: ['quads'],
  bodyweightLoaded: false,
};

const meta = {
  title: 'features/EditSetSheet',
  component: EditSetSheet,
  args: {
    open: true,
    onOpenChange: () => undefined,
    exercise: SQUAT,
    index: 1,
    set: { load: '50', reps: 12 },
    plan: { load: 50, reps: 12 },
    previous: { load: '50', reps: 11 },
    last: { load: 45, reps: 12 },
    onDone: () => undefined,
  },
  decorators: [
    (Story) => <QueryClientProvider client={new QueryClient()}>{Story()}</QueryClientProvider>,
  ],
} satisfies Meta<typeof EditSetSheet>;
export default meta;
type Story = StoryObj<typeof meta>;

/** A squat, second set: the plan, the set before and last time; the weight steps by 5 kg. */
export const Squat: Story = {};

/** The first set of an exercise added during the workout: nothing to copy. */
export const NothingToCopy: Story = {
  args: { index: 0, set: { load: '', reps: 0 }, plan: null, previous: null, last: null },
};

/** Weighted pull-ups: the added weight. */
export const AddedWeight: Story = {
  args: {
    exercise: {
      name: 'Подтягивания с отягощением',
      equipment: ['pull-up-bar', 'dip-belt'],
      movements: ['vertical-pull'],
      primaryMuscles: ['lats'],
      bodyweightLoaded: true,
    },
    set: { load: '22,5', reps: 6 },
    plan: { load: 22.5, reps: 6 },
    previous: { load: '22,5', reps: 7 },
    last: { load: 20, reps: 7 },
  },
};

/** A tick with no weight on a bar (task 061): the sheet says what is missing and waits for it. */
export const AsksForWeight: Story = {
  args: {
    index: 0,
    set: { load: '', reps: 8 },
    plan: null,
    previous: null,
    last: null,
    ask: 'load',
  },
};

/** Pull-ups with no weight: «Без веса» is an answer of its own — an explicit 0. */
export const AsksForWeightPullUps: Story = {
  args: {
    ...AddedWeight.args,
    index: 0,
    set: { load: '', reps: 6 },
    plan: null,
    previous: null,
    last: null,
    ask: 'load',
  },
};

/** A tick with 0 reps: the sheet asks for the reps. */
export const AsksForReps: Story = {
  args: {
    index: 0,
    set: { load: '40', reps: 0 },
    plan: null,
    previous: null,
    last: null,
    ask: 'reps',
  },
};
