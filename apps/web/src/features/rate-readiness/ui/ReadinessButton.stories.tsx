import type { Meta, StoryObj } from '@storybook/react-vite';
import { ReadinessButton } from './ReadinessButton';

const meta = {
  title: 'features/ReadinessButton',
  component: ReadinessButton,
  args: { value: null, onClick: () => undefined },
} satisfies Meta<typeof ReadinessButton>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Not rated yet: an empty ring. */
export const NotRated: Story = {};
export const Green: Story = { args: { value: 'green' } };
export const Orange: Story = { args: { value: 'orange' } };
export const Red: Story = { args: { value: 'red' } };
