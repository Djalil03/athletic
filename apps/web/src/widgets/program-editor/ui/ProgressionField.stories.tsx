import type { ProgressionMethod } from '@athletic/core';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { ProgressionField } from './ProgressionField';

const meta = {
  title: 'widgets/ProgressionField',
  component: ProgressionField,
  args: {
    value: { type: 'waveReview', increments: [2.5, 5] },
    onChange: () => undefined,
    errors: {},
  },
  decorators: [(Story) => <div className="max-w-xl">{Story()}</div>],
  render: function Render(args) {
    const [value, setValue] = useState<ProgressionMethod | undefined>(args.value);
    return <ProgressionField {...args} value={value} onChange={setValue} />;
  },
} satisfies Meta<typeof ProgressionField>;
export default meta;
type Story = StoryObj<typeof meta>;

/** The streetlifting strength variant: the athlete picks +2,5 or +5 after each block. */
export const WaveReview: Story = {};

/** The volume variant: the 1RM does not grow by itself. */
export const None: Story = { args: { value: { type: 'none' } } };

/** 3 kg was added: the API's error is on the chip and under the field. */
export const NotAMultiple: Story = {
  args: {
    value: { type: 'waveReview', increments: [2.5, 3, 5] },
    errors: { 'increments.1': 'not_a_multiple' },
  },
};

/** Every step removed. */
export const Empty: Story = {
  args: { value: { type: 'waveReview', increments: [] }, errors: { increments: 'empty' } },
};
