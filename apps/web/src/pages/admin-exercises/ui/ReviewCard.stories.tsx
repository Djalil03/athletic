import type { Meta, StoryObj } from '@storybook/react-vite';
import type { AdminExerciseDto } from '@/shared/api';
import { ReviewCard } from './ReviewCard';

const exercise = {
  id: 'ab',
  updatedAt: '2026-12-01T10:00:00.000Z',
  slug: 'ab-roller',
  equipment: ['other'],
  primaryMuscles: ['core'],
  secondaryMuscles: [],
  movements: [],
  bodyweightLoaded: false,
  repTolerance: 1,
  category: 'strength',
  level: 'intermediate',
  mechanic: 'compound',
  force: 'pull',
  images: [],
  source: 'free-exercise-db',
  sourceRef: 'Ab_Roller',
  hidden: false,
  reviewPriority: true,
  missingLocales: [],
  translations: [
    { locale: 'en', name: 'Ab Roller', technique: null, aliases: [], status: 'reviewed' },
    {
      locale: 'ru',
      name: 'Раскатка ролика для пресса',
      technique: 'Встаньте на колени, ролик перед собой.\nМедленно выкатите ролик вперёд.',
      aliases: ['ролик'],
      status: 'machine',
    },
  ],
} as AdminExerciseDto;

const meta = {
  title: 'pages/admin/ReviewCard',
  component: ReviewCard,
  args: {
    exercise,
    locale: 'ru',
    fieldId: 'review-ab',
    saving: false,
    errors: {},
    onReviewed: () => undefined,
    onSkip: () => undefined,
  },
  decorators: [(Story) => <div className="max-w-3xl">{Story()}</div>],
} satisfies Meta<typeof ReviewCard>;
export default meta;
type Story = StoryObj<typeof meta>;

/** A machine draft with one alias: the name, aliases as chips, the instruction folded. */
export const Draft: Story = {};

/** The name was left empty: the error stays at the field. */
export const WithError: Story = { args: { errors: { name: 'required' } } };
