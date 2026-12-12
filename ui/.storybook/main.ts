import { join } from 'node:path';
import type { StorybookConfig } from '@storybook/react-vite';

const config: StorybookConfig = {
  stories: [join(process.cwd(), 'src/**/*.stories.@(ts|tsx)')],
  staticDirs: [{ from: join(process.cwd(), 'src/assets/brands'), to: '/brands' }],
  addons: ['@storybook/addon-docs', '@storybook/addon-a11y', '@storybook/addon-themes'],
  framework: { name: '@storybook/react-vite', options: {} },
  core: { disableTelemetry: true },
};

export default config;
