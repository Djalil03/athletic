import type { Meta, StoryObj } from '@storybook/react-vite';
import { Logo } from './Logo';

const meta = { title: 'shared/Logo', component: Logo } satisfies Meta<typeof Logo>;
export default meta;
type Story = StoryObj<typeof meta>;

/** The header mark, 28px. */
export const Mark: Story = { args: { variant: 'mark' } };

/** The sign-in wordmark, 20px high. */
export const Wordmark: Story = { args: { variant: 'wordmark' } };
