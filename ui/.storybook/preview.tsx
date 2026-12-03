import { withThemeByDataAttribute } from '@storybook/addon-themes';
import type { Preview } from '@storybook/react-vite';
import '../src/styles/fonts.css';
import '../src/styles/index.css';

const preview: Preview = {
  parameters: {
    layout: 'fullscreen',
    a11y: { test: 'error' },
    options: {
      storySort: {
        order: [
          'Foundations',
          ['*', ['Default', '*']],
          'Atoms',
          ['Button', ['Default', 'Secondary', 'Ghost', 'Tertiary', 'Skip'], '*', ['Default', '*']],
          'Molecules',
          ['*', ['Default', '*']],
          'Organisms',
          ['*', ['Default', '*']],
        ],
      },
    },
  },
  decorators: [
    // White frame in the light theme so colors read true; the dark theme keeps its canvas.
    (Story, context) => (
      <div
        className={`min-h-screen p-4 text-fg ${context.globals['theme'] === 'dark' ? 'bg-canvas' : 'bg-white'}`}
      >
        <Story />
      </div>
    ),
    withThemeByDataAttribute({
      themes: { light: 'light', dark: 'dark' },
      defaultTheme: 'light',
      attributeName: 'data-theme',
    }),
  ],
};

export default preview;
