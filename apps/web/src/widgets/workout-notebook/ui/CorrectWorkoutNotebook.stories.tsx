import type { Meta, StoryObj } from '@storybook/react-vite';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { WorkoutHistoryItemDto } from '@/shared/api';
import { CorrectWorkoutNotebook } from './CorrectWorkoutNotebook';

const workout: WorkoutHistoryItemDto = {
  id: 'w1',
  kind: 'program',
  performedOn: '2026-10-20',
  notes: 'Плечо тянуло на последнем подходе',
  editable: true,
  sessionName: 'Турник',
  readiness: 'green',
  block: 1,
  week: 1,
  phase: 'intensification',
  durationMinutes: null,
  tonnage: 0,
  exercises: [
    {
      exerciseId: 'pull',
      name: 'Подтягивания с отягощением',
      bodyweightLoaded: true,
      sets: [
        { id: 's1', load: 22.5, totalLoad: 102.5, reps: 5, restSeconds: null, kind: 'working' },
        { id: 's2', load: 22.5, totalLoad: 102.5, reps: 5, restSeconds: 150, kind: 'working' },
        { id: 's3', load: 22.5, totalLoad: 102.5, reps: 4, restSeconds: 172, kind: 'working' },
      ],
      outcome: 'miss',
      missedReps: 1,
      oneRepMaxBefore: 130,
      oneRepMaxAfter: 127.5,
      isPr: false,
    },
    {
      exerciseId: 'curl',
      name: 'Сгибания на бицепс',
      bodyweightLoaded: false,
      sets: [
        { id: 'c1', load: 15, totalLoad: 15, reps: 12, restSeconds: null, kind: 'working' },
        { id: 'c2', load: 15, totalLoad: 15, reps: 10, restSeconds: 95, kind: 'working' },
      ],
      outcome: null,
      missedReps: null,
      oneRepMaxBefore: null,
      oneRepMaxAfter: null,
      isPr: false,
    },
  ],
};

const meta = {
  title: 'widgets/CorrectWorkoutNotebook',
  component: CorrectWorkoutNotebook,
  args: { workout, onSaved: () => undefined, onLocked: () => undefined, onCancel: () => undefined },
  decorators: [
    (Story) => (
      <QueryClientProvider client={new QueryClient()}>
        <div className="max-w-xl">{Story()}</div>
      </QueryClientProvider>
    ),
  ],
} satisfies Meta<typeof CorrectWorkoutNotebook>;
export default meta;

/** A programme session: weights, reps and the note change, nothing else. */
export const ProgramSession: StoryObj<typeof meta> = {};

/** A free workout: no phase, the title says it. */
export const Free: StoryObj<typeof meta> = {
  args: {
    workout: { ...workout, kind: 'free', sessionName: null, phase: undefined, notes: null },
  },
};
