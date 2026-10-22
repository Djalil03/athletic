import type { Meta, StoryObj } from '@storybook/react-vite';
import { MuscleMap } from './MuscleMap';

const meta = {
  title: 'entities/MuscleMap',
  component: MuscleMap,
  // On a card, as in the exercise card: the regions hold their contrast against surface.
  decorators: [(Story) => <div className="max-w-md rounded-xl bg-surface p-4">{Story()}</div>],
} satisfies Meta<typeof MuscleMap>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Pull-ups: lats primary; biceps, rear delts, forearms, upper back secondary. */
export const PullUps: Story = {
  args: {
    primary: ['lats'],
    secondary: ['biceps', 'rear-delts', 'brachioradialis', 'forearm-flexors', 'upper-back'],
  },
};

/** Bench press: chest; triceps and front delts. */
export const BenchPress: Story = {
  args: { primary: ['chest'], secondary: ['triceps', 'front-delts'] },
};

/** Back squat: quads and glutes; hamstrings and core. */
export const Squat: Story = {
  args: { primary: ['quads', 'glutes'], secondary: ['hamstrings', 'core'] },
};

/** Pronation on the cable (armwrestling): the forearm, front only. */
export const Pronation: Story = {
  args: { primary: ['forearm-flexors'], secondary: ['brachioradialis'] },
};

/** Every lit muscle is on the back: one side only. */
export const BackOnly: Story = {
  args: { primary: ['lats', 'upper-back'], secondary: ['rear-delts', 'lower-back'] },
};

/** Small, for a list row. */
export const Small: Story = { args: { primary: ['lats'], secondary: ['biceps'], size: 'sm' } };
