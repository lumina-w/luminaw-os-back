import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: 'list',
  use: {
    // Registry hostname (environment standard); Chromium resolves *.localhost to loopback.
    baseURL: 'http://ui.luminaw.localhost:6006',
  },
  webServer: {
    // Listens on every interface; readiness is checked on the port.
    command: 'pnpm run preview-storybook --host 0.0.0.0',
    port: 6006,
    reuseExistingServer: !process.env.CI,
    timeout: 60000,
  },
});
