import type { Meta, StoryObj } from '@storybook/react-vite';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  getActiveProgramQueryKey,
  getListOverridesQueryKey,
  type OverrideItemDto,
  type UserProgramDto,
} from '@/shared/api';
import { ProgramVersionCard } from './ProgramVersionCard';

const named = (id: string, name: string) => ({ id, name });
const program: UserProgramDto = {
  id: 'up',
  programId: 'street',
  programName: 'Стритлифтинг',
  variant: 'strength',
  startedOn: '2026-10-01',
  status: 'active',
  position: { block: 0, week: 1, weeksPerBlock: 4, blocks: 3 },
  overridesCount: 3,
};
const items: OverrideItemDto[] = [
  {
    slotId: 'b-dips',
    source: 'template',
    sessionId: 'B',
    sessionName: 'Брусья',
    exercise: named('machine', 'Брусья в тренажёре'),
    authorExercise: named('dip', 'Отжимания на брусьях с отягощением'),
    sets: null,
    authorSets: 3,
    hidden: false,
    moved: false,
  },
  {
    slotId: 'legs-calves',
    source: 'template',
    sessionId: 'legs',
    sessionName: 'Ноги',
    exercise: named('calf', 'Подъёмы на икры'),
    authorExercise: named('calf', 'Подъёмы на икры'),
    sets: 4,
    authorSets: 3,
    hidden: false,
    moved: false,
  },
  {
    slotId: 'w1:3',
    source: 'added',
    sessionId: 'A',
    sessionName: 'Турник',
    exercise: named('push', 'Отжимания'),
    authorExercise: null,
    sets: 3,
    authorSets: null,
    hidden: false,
    moved: false,
  },
];

const client = () => {
  const qc = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity, retry: false } },
  });
  qc.setQueryData(getActiveProgramQueryKey(), program);
  qc.setQueryData(getListOverridesQueryKey(), items);
  return qc;
};

const meta = {
  title: 'features/ProgramVersionCard',
  component: ProgramVersionCard,
  decorators: [
    (Story) => (
      <QueryClientProvider client={client()}>
        <div className="max-w-xl">{Story()}</div>
      </QueryClientProvider>
    ),
  ],
} satisfies Meta<typeof ProgramVersionCard>;
export default meta;

/** Three edits: a replaced exercise, 4 sets instead of 3, an own exercise. Open the list. */
export const ThreeEdits: StoryObj<typeof meta> = {};
