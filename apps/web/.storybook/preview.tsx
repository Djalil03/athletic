import { withThemeByDataAttribute } from '@storybook/addon-themes';
import type { Preview } from '@storybook/react-vite';
import '../src/app/styles.css';
import '../src/shared/i18n';

const preview: Preview = {
  decorators: [
    // The theme toolbar sets data-theme on <html>, like the app does; the page background is `bg`.
    withThemeByDataAttribute({
      themes: { light: 'light', dark: 'dark' },
      defaultTheme: 'light',
      attributeName: 'data-theme',
    }),
  ],
  parameters: {
    layout: 'padded',
    backgrounds: { disable: true },
    // Violations fail story tests; the panel shows them while developing.
    a11y: { test: 'error' },
  },
};
export default preview;
