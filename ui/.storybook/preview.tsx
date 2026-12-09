import { withThemeByDataAttribute } from '@storybook/addon-themes';
import type { Preview } from '@storybook/react-vite';
import '@/styles/fonts.css';
import '@/styles/index.css';

const preview: Preview = {
  parameters: {
    layout: 'fullscreen',
    a11y: { test: 'error' },
    options: {
      storySort: {
        method: 'alphabetical',
        order: [
          'Foundations',
          ['*', ['Default', '*']],
          'Atoms',
          [
            'Avatar',
            'Badge',
            'Button',
            ['Default', 'Secondary', 'Ghost', 'Tertiary', '*'],
            'Checkbox',
            'Chip',
            'ChoiceChip',
            'Code',
            'Divider',
            'ErrorText',
            'Eyebrow',
            'FilterChip',
            'FloatingButton',
            'Heading',
            'HelperText',
            'Icon',
            'IconButton',
            'Index',
            'Input',
            'Kbd',
            'Label',
            'LanguageToggle',
            'List',
            'Marker',
            'NavLink',
            'Numeral',
            'Price',
            'ProgressBar',
            'Radio',
            'Select',
            'Skeleton',
            'Slider',
            'Spinner',
            'StatusBadge',
            'StatusDot',
            'Switch',
            'Tag',
            'Text',
            'Textarea',
            'TextLink',
            'ThemeToggle',
            'Tooltip',
            'VisuallyHidden',
            '*',
          ],
          'Molecules',
          ['*', ['Default', '*']],
          'Organisms',
          ['*', ['Default', '*']],
          'Templates',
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
