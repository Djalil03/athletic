import type { Meta, StoryObj } from '@storybook/react-vite';
import { DayTotals } from './DayTotals';

const targets = { kcal: 2650, protein: 160, fat: 72, carbs: 340 };
const diff = (total: typeof targets) => ({
  kcal: total.kcal - targets.kcal,
  protein: total.protein - targets.protein,
  fat: total.fat - targets.fat,
  carbs: total.carbs - targets.carbs,
});

const meta = {
  title: 'widgets/DayTotals',
  component: DayTotals,
  parameters: { layout: 'padded' },
  decorators: [
    (Story) => (
      <div style={{ maxWidth: 420 }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof DayTotals>;
export default meta;
type Story = StoryObj<typeof meta>;

const midday = { kcal: 1840, protein: 98, fat: 51, carbs: 230 };
export const Midday: Story = { args: { total: midday, targets, against: diff(midday) } };

const over = { kcal: 2770, protein: 171, fat: 90, carbs: 330 };
/** Over the target: a number in ink, not red. */
export const Over: Story = { args: { total: over, targets, against: diff(over) } };

const empty = { kcal: 0, protein: 0, fat: 0, carbs: 0 };
export const Empty: Story = { args: { total: empty, targets, against: diff(empty) } };

/** No body weight yet: what was eaten, no targets. */
export const NoTargets: Story = {
  args: {
    total: midday,
    targets: null,
    against: null,
    note: <p className="body-sm m-0 text-ink-muted">Укажите вес тела — норма считается от него</p>,
  },
};
