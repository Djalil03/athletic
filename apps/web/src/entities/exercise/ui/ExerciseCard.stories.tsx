import type { Meta, StoryObj } from '@storybook/react-vite';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  getGetExerciseHistoryQueryKey,
  getGetExerciseQueryKey,
  type ExerciseCardDto,
  type ExerciseHistoryDto,
} from '@/shared/api';
import { ExerciseCard } from './ExerciseCard';
import { ExerciseCardSheet } from './ExerciseCardSheet';

const card: ExerciseCardDto = {
  id: 'pull',
  slug: 'weighted-pull-up',
  name: 'Подтягивания с отягощением',
  technique: null,
  equipment: ['pull-up-bar', 'dip-belt'],
  primaryMuscles: ['lats'],
  secondaryMuscles: ['biceps', 'rear-delts'],
  movements: [],
  bodyweightLoaded: true,
  repTolerance: 0.9,
  category: 'strength',
  level: 'intermediate',
  mechanic: 'compound',
  force: 'pull',
  // Storybook has no /media: the photos are left out, their place is tested in the app.
  images: [],
  aliases: ['подтягивания с весом'],
  translationStatus: 'reviewed',
  own: false,
  steps: [
    'Повесьте блин на пояс и возьмитесь за турник хватом сверху.',
    'Подтянитесь, пока подбородок не окажется выше перекладины.',
    'Медленно опуститесь на прямые руки.',
  ],
};
const history: ExerciseHistoryDto = {
  last: {
    performedOn: '2026-10-14',
    sets: [1, 2, 3].map(() => ({ load: 22.5, totalLoad: 102.5, reps: 7 })),
  },
  bestOneRepMax: 136.25,
  points: [128, 130, 131.5, 133, 136.25].map((oneRepMax, i) => ({
    performedOn: `2026-09-${String(10 + i * 7)}`,
    oneRepMax,
  })),
};

const meta = {
  title: 'entities/ExerciseCard',
  component: ExerciseCard,
  args: { card, history },
  decorators: [(Story) => <div className="max-w-xl">{Story()}</div>],
} satisfies Meta<typeof ExerciseCard>;
export default meta;
type Story = StoryObj<typeof meta>;

/** With my history: last time, best 1RM, the small chart. */
export const WithHistory: Story = {};

/** Not done yet; a machine translation is marked. */
export const NeverDone: Story = {
  args: {
    card: { ...card, translationStatus: 'machine', aliases: [] },
    history: { last: null, bestOneRepMax: null, points: [] },
  },
};

/** Over the picker: its button adds the exercise to the workout. */
export const Sheet: StoryObj<typeof ExerciseCardSheet> = {
  render: () => {
    const qc = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
    qc.setQueryData(getGetExerciseQueryKey(card.id), card);
    qc.setQueryData(getGetExerciseHistoryQueryKey(card.id), history);
    return (
      <QueryClientProvider client={qc}>
        <ExerciseCardSheet
          exercise={{ id: card.id, name: card.name }}
          onClose={() => undefined}
          action={{ label: 'Добавить в тренировку', onClick: () => undefined }}
        />
      </QueryClientProvider>
    );
  },
};
