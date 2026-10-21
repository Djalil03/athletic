import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import type { WeekSessionDto } from '@/shared/api';
import { WeekStrip } from './WeekStrip';

const session = (sessionId: string, name: string, status: WeekSessionDto['status']) => ({
  sessionId,
  name,
  status,
});

const meta = {
  title: 'widgets/WeekStrip',
  component: WeekStrip,
  args: {
    items: [],
    selected: null,
    onSelect: () => undefined,
    onOpenDone: () => undefined,
  },
  decorators: [(Story) => <div className="max-w-xl">{Story()}</div>],
  render: function Render(args) {
    const [selected, setSelected] = useState(args.selected);
    return <WeekStrip {...args} selected={selected} onSelect={setSelected} />;
  },
} satisfies Meta<typeof WeekStrip>;
export default meta;
type Story = StoryObj<typeof meta>;

/** The start of a week: everything to do, the first one picked. */
export const NewWeek: Story = {
  args: {
    selected: 'A',
    items: [
      session('A', 'Турник', 'todo'),
      session('B', 'Брусья', 'todo'),
      session('legs', 'Ноги', 'todo'),
      session('arm1', 'Арм 1', 'todo'),
      session('arm2', 'Арм 2', 'todo'),
    ],
  },
};

/** B and A done (in that order), legs next. */
export const MidWeek: Story = {
  args: {
    selected: 'legs',
    items: [
      session('A', 'Турник', 'done'),
      session('B', 'Брусья', 'done'),
      session('legs', 'Ноги', 'todo'),
      session('arm1', 'Арм 1', 'todo'),
      session('arm2', 'Арм 2', 'todo'),
    ],
  },
};

/** A skipped arm day (an earlier week reopened after a deletion). */
export const WithSkip: Story = {
  args: {
    selected: 'arm2',
    items: [
      session('A', 'Турник', 'done'),
      session('B', 'Брусья', 'done'),
      session('legs', 'Ноги', 'done'),
      session('arm1', 'Арм 1', 'skipped'),
      session('arm2', 'Арм 2', 'todo'),
    ],
  },
};
