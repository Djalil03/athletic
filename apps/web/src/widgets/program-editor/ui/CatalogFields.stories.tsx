import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { emptyProgram, type ProgramForm } from '@/entities/program';
import { CatalogFields } from './CatalogFields';

const fullbody: ProgramForm = {
  ...emptyProgram(),
  goal: 'mass',
  level: 'novice',
  daysPerWeek: [3],
  sessionMinutes: 60,
  equipment: ['barbell', 'dumbbells', 'bench', 'rack'],
  fitsIf: {
    ru: 'вы занимаетесь меньше года и готовы к трём тренировкам в неделю',
    kk: '',
    en: 'you have trained for less than a year and have three evenings a week',
  },
};

const meta = {
  title: 'widgets/CatalogFields',
  component: CatalogFields,
  args: { value: fullbody, onChange: () => undefined, errors: {} },
  decorators: [(Story) => <div className="max-w-3xl">{Story()}</div>],
  render: function Render(args) {
    const [value, setValue] = useState(args.value);
    return <CatalogFields {...args} value={value} onChange={setValue} />;
  },
} satisfies Meta<typeof CatalogFields>;
export default meta;
type Story = StoryObj<typeof meta>;

/** «Фулбади 3 дня»: everything the card and the pick read. */
export const Filled: Story = {};

/** A new draft: nothing set yet. */
export const Empty: Story = { args: { value: emptyProgram() } };

/** «Опубликовать» without a goal, a level and days: the API's errors at the fields. */
export const NotReadyToPublish: Story = {
  args: {
    value: emptyProgram(),
    errors: { goal: 'required', level: 'required', daysPerWeek: 'required' },
  },
};
