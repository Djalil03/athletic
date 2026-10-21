import type { Readiness } from '@athletic/core';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { ReadinessLights } from './ReadinessLights';

const meta = {
  title: 'features/ReadinessLights',
  component: ReadinessLights,
  args: { value: null, onChange: () => undefined },
  decorators: [(Story) => <div className="max-w-md">{Story()}</div>],
} satisfies Meta<typeof ReadinessLights>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Interactive: Story = {
  render: function Render() {
    const [value, setValue] = useState<Readiness | null>(null);
    return <ReadinessLights value={value} onChange={setValue} />;
  },
};

export const Green: Story = { args: { value: 'green' } };
export const Orange: Story = { args: { value: 'orange' } };
export const Red: Story = { args: { value: 'red' } };
