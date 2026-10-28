import type { Meta, StoryObj } from '@storybook/react-vite';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { WorkoutHistoryItemDto } from '@/shared/api';
import { DeleteWorkoutSheet } from './DeleteWorkoutSheet';

const workout: WorkoutHistoryItemDto = {
  id: 'w1',
  kind: 'program',
  performedOn: '2026-10-20',
  editable: true,
  sessionName: 'Брусья',
  block: 1,
  week: 1,
  durationMinutes: null,
  tonnage: 0,
  exercises: [],
};

const meta = {
  title: 'features/DeleteWorkoutSheet',
  component: DeleteWorkoutSheet,
  args: { workout, after: 'back', open: true, onOpenChange: () => undefined },
  decorators: [
    (Story) => <QueryClientProvider client={new QueryClient()}>{Story()}</QueryClientProvider>,
  ],
} satisfies Meta<typeof DeleteWorkoutSheet>;
export default meta;
type Story = StoryObj<typeof meta>;

/** A session of the running week: it comes back to the week strip. */
export const ThisWeek: Story = {};

/** The week closed after it: its place becomes a skip. */
export const ClosedWeek: Story = { args: { after: 'skip' } };

/** A free workout: nothing comes back, nothing is skipped. */
export const Free: Story = { args: { after: null, workout: { ...workout, kind: 'free' } } };
