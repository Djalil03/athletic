import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { ScrubNumber } from './ScrubNumber';

const meta = {
  title: 'features/ScrubNumber',
  component: ScrubNumber,
  args: { label: 'Вес 50 кг', children: '50', onSteps: () => undefined, onTap: () => undefined },
} satisfies Meta<typeof ScrubNumber>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Drag up and down (or ↑ / ↓): 2,5 kg a step; a tap would open the edit sheet. */
export const Weight: Story = {
  render: function Render(args) {
    const [value, setValue] = useState(50);
    return (
      <ScrubNumber
        {...args}
        label={`Вес ${String(value)} кг`}
        onSteps={(steps) => setValue((v) => Math.max(0, v + steps * 2.5))}
        className="flex w-40 flex-col items-center gap-1 rounded-lg bg-surface-sunken py-4"
      >
        <span className="numeral-xl">{String(value).replace('.', ',')}</span>
        <span className="caption text-ink-muted">кг</span>
      </ScrubNumber>
    );
  },
};
