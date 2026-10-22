import type { Meta, StoryObj } from '@storybook/react-vite';
import type { ProgramSummaryDto } from '@/shared/api';
import { ProgramBadges } from './ProgramBadges';

const fullbody: ProgramSummaryDto = {
  id: 'fullbody-3',
  slug: 'fullbody-3',
  tier: 'base',
  sport: 'fitness',
  name: 'Фулбади 3 дня',
  description: null,
  variants: ['mass'],
  weeksPerBlock: 4,
  blocks: 6,
  sessionsPerWeek: 2,
  goal: 'mass',
  level: 'novice',
  daysPerWeek: [3],
  sessionMinutes: 60,
  equipment: [],
  fitsIf: null,
  published: true,
};

const meta = {
  title: 'entities/ProgramBadges',
  component: ProgramBadges,
  args: { program: fullbody },
} satisfies Meta<typeof ProgramBadges>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Catalogue: Story = {};

/** The author's programme. */
export const Author: Story = {
  args: {
    program: {
      ...fullbody,
      tier: 'author',
      name: 'Стритлифтинг',
      goal: 'sport',
      level: 'intermediate',
      daysPerWeek: [5],
      sessionMinutes: 75,
    },
  },
};

/** Two ways by days a week. */
export const TwoWays: Story = {
  args: { program: { ...fullbody, daysPerWeek: [3, 6], sessionMinutes: 70 } },
};

/** A draft, as the admin sees it in the catalogue. */
export const Draft: Story = { args: { program: { ...fullbody, published: false } } };
