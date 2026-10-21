import type { StorybookConfig } from '@storybook/react-vite';

// Uses vite.config.ts (aliases, Tailwind), so stories render exactly like the app.
const config: StorybookConfig = {
  stories: ['../src/**/*.stories.@(ts|tsx)'],
  addons: ['@storybook/addon-a11y', '@storybook/addon-themes'],
  framework: { name: '@storybook/react-vite', options: {} },
  core: { disableTelemetry: true },
};
export default config;
