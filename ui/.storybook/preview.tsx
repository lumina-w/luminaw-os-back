import { withThemeByDataAttribute } from '@storybook/addon-themes';
import type { Preview } from '@storybook/react-vite';
import '../src/styles/fonts.css';
import '../src/styles/index.css';

const preview: Preview = {
  parameters: {
    layout: 'padded',
    a11y: { test: 'error' },
  },
  globalTypes: {
    brand: {
      description: 'Brand override (data-brand)',
      toolbar: { icon: 'paintbrush', items: ['wavival', 'lumina-w'], dynamicTitle: true },
    },
  },
  initialGlobals: { brand: 'wavival' },
  decorators: [
    (Story, context) => (
      <div className="bg-canvas p-4 text-fg" data-brand={context.globals.brand as string}>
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
