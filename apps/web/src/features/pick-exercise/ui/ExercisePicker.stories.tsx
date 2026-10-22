import type { Meta, StoryObj } from '@storybook/react-vite';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  getGetMeQueryKey,
  getListExercisesQueryKey,
  type ExerciseListItemDto,
  type UserDto,
} from '@/shared/api';
import { initialFilters, searchParams } from '../model/filters';
import { ExercisePicker } from './ExercisePicker';
import { MyGymSheet } from './MyGymSheet';
import { OwnExerciseSheet } from './OwnExerciseSheet';

const item = (id: string, name: string, patch: Partial<ExerciseListItemDto> = {}) =>
  ({
    id,
    slug: id,
    name,
    technique: null,
    equipment: ['barbell'],
    primaryMuscles: ['lats'],
    secondaryMuscles: [],
    movements: [],
    bodyweightLoaded: false,
    repTolerance: 1,
    category: 'strength',
    level: 'beginner',
    images: [],
    aliases: [],
    translationStatus: 'reviewed',
    recent: false,
    own: false,
    ...patch,
  }) as ExerciseListItemDto;

const catalog = [
  item('weighted-pull-up', 'Подтягивания с отягощением', { recent: true, bodyweightLoaded: true }),
  item('bench-press', 'Жим штанги лёжа', { primaryMuscles: ['chest'], recent: true }),
  item('barbell-row', 'Тяга штанги в наклоне', { primaryMuscles: ['upper-back', 'lats'] }),
  item('cable-row-one-arm', 'Тяга в кроссовере одной рукой', { own: true, equipment: ['cable'] }),
  item('hammer-curl', 'Молотковые сгибания', { primaryMuscles: ['brachioradialis'] }),
  item('romanian-deadlift', 'Румынская тяга', { primaryMuscles: ['hamstrings', 'glutes'] }),
];

const me = (gymEquipment: string[] | null) =>
  ({
    id: 'u',
    email: 'athlete@example.com',
    displayName: 'Атлет',
    locale: 'ru',
    role: 'user',
    gymEquipment,
  }) as UserDto;

/** The first page of the search as the server would give it, without a server. */
const client = (gym: string[] | null) => {
  const qc = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity, retry: false } },
  });
  qc.setQueryData(getGetMeQueryKey(), me(gym));
  qc.setQueryData([...getListExercisesQueryKey(searchParams(initialFilters(gym), '')), 'pages'], {
    pages: [{ items: catalog, nextCursor: null }],
    pageParams: [undefined],
  });
  return qc;
};

const meta = {
  title: 'features/ExercisePicker',
  component: ExercisePicker,
  args: {
    open: true,
    onOpenChange: () => undefined,
    title: '+ упражнение',
    onPick: () => undefined,
  },
  decorators: [
    (Story, ctx) => (
      <QueryClientProvider
        client={client((ctx.parameters as { gym?: string[] | null }).gym ?? null)}
      >
        {Story()}
      </QueryClientProvider>
    ),
  ],
} satisfies Meta<typeof ExercisePicker>;
export default meta;
type Story = StoryObj<typeof meta>;

/** "+ упражнение": recent first, the athlete's own one marked. */
export const Add: Story = {};

/** «Мой зал» set in the profile: the switch is on from the start. */
export const WithMyGym: Story = { parameters: { gym: ['barbell', 'dumbbells', 'pull-up-bar'] } };

/** "Заменить": the slot's alternatives on top. */
export const Replace: Story = {
  args: {
    title: 'Заменить: Жим штанги лёжа',
    alternatives: [item('dumbbell-press', 'Жим гантелей лёжа', { primaryMuscles: ['chest'] })],
    exclude: ['bench-press'],
  },
};

/** «Мой зал» from the profile menu. */
export const MyGym: StoryObj<typeof MyGymSheet> = {
  parameters: { gym: ['barbell', 'dumbbells'] },
  render: () => <MyGymSheet open onOpenChange={() => undefined} />,
};

/** «Создать «…»»: a name from the search, one primary muscle, the rest folded away. */
export const OwnExercise: StoryObj<typeof OwnExerciseSheet> = {
  render: () => (
    <OwnExerciseSheet
      open
      onOpenChange={() => undefined}
      initial={{ name: 'Тяга в кроссовере одной рукой' }}
      onSaved={() => undefined}
    />
  ),
};
