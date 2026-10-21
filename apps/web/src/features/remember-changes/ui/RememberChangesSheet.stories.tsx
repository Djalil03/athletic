import type { Meta, StoryObj } from '@storybook/react-vite';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { getGetWorkoutChangesQueryKey, type WorkoutChangeDto } from '@/shared/api';
import { RememberChangesSheet } from './RememberChangesSheet';

const named = (id: string, name: string) => ({ id, name });
const base = {
  slotId: 'slot',
  exercise: null,
  previous: null,
  sets: null,
  previousSets: null,
  order: null,
};
const changes: WorkoutChangeDto[] = [
  {
    ...base,
    index: 0,
    kind: 'replace',
    exercise: named('machine', 'Брусья в тренажёре'),
    previous: named('dip', 'Отжимания на брусьях с отягощением'),
  },
  {
    ...base,
    index: 1,
    kind: 'sets',
    exercise: named('calf', 'Подъёмы на икры'),
    sets: 4,
    previousSets: 3,
  },
  { ...base, index: 2, kind: 'hide', exercise: named('gripper', 'Кистевой эспандер') },
  { ...base, index: 3, kind: 'add', exercise: named('push', 'Отжимания'), sets: 3 },
  { ...base, index: 4, kind: 'reorder', slotId: null },
];

/** The workout's changes as GET /me/workouts/:id/changes returns them, without a server. */
const client = () => {
  const qc = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity, retry: false } },
  });
  qc.setQueryData(getGetWorkoutChangesQueryKey('w1'), changes);
  return qc;
};

const meta = {
  title: 'features/RememberChangesSheet',
  component: RememberChangesSheet,
  args: { workoutId: 'w1', onClose: () => undefined },
  decorators: [(Story) => <QueryClientProvider client={client()}>{Story()}</QueryClientProvider>],
} satisfies Meta<typeof RememberChangesSheet>;
export default meta;

/** Every kind of change after a workout, all switched off. */
export const AllKinds: StoryObj<typeof meta> = {};
