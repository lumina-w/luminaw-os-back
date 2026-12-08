import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { loadEnv, type Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

const require = createRequire(import.meta.url);

// The install icons and colours come from w-ui, never from local copies.
const brandIcons = ['icon-192.png', 'icon-512.png', 'icon-maskable-512.png'];

function brandFile(name: string): Buffer {
  return readFileSync(require.resolve(`@lumina-w/w-ui/brands/lumina-w/${name}`));
}

function canvasColour(): string {
  const tokens = JSON.parse(
    readFileSync(require.resolve('@lumina-w/w-ui/tokens.json'), 'utf8'),
  ) as { palette: Record<string, string>; color: { light: Record<string, string> } };
  const reference = tokens.color.light['bg-canvas'].replace(/^\{palette\.|\}$/g, '');
  return tokens.palette[reference];
}

/** Emits the w-ui brand icons at fixed paths so the web app manifest can name them. */
function brandIconsPlugin(): Plugin {
  return {
    name: 'lumina-brand-icons',
    apply: 'build',
    generateBundle() {
      for (const name of brandIcons) {
        this.emitFile({ type: 'asset', fileName: `pwa/${name}`, source: brandFile(name) });
      }
    },
  };
}

const APP_ENVS = ['local', 'dev', 'stg', 'prod'];

export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const appEnv = process.env.APP_ENV || env.APP_ENV || '';
  // Environment standard: the dev server only starts when it knows where it runs.
  if (command === 'serve' && !process.env.VITEST && !APP_ENVS.includes(appEnv)) {
    throw new Error('APP_ENV must be local, dev, stg or prod.');
  }
  const apiTarget = process.env.VITE_API_TARGET || env.VITE_API_TARGET || 'http://api:8001';

  return {
    resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
    plugins: [
      react(),
      tailwindcss(),
      brandIconsPlugin(),
      VitePWA({
        registerType: 'prompt',
        injectRegister: false,
        manifest: {
          name: 'Lúmina W OS',
          short_name: 'Lúmina OS',
          id: '/',
          start_url: '/',
          scope: '/',
          display: 'standalone',
          background_color: canvasColour(),
          theme_color: canvasColour(),
          icons: [
            { src: '/pwa/icon-192.png', sizes: '192x192', type: 'image/png' },
            { src: '/pwa/icon-512.png', sizes: '512x512', type: 'image/png' },
            {
              src: '/pwa/icon-maskable-512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,woff2,png,ico}'],
          // The 3D office is cached the first time it is opened, which keeps the install light.
          globIgnores: ['office/**', '**/Office3D-*.js'],
          navigateFallback: '/index.html',
          navigateFallbackDenylist: [/^\/api\//, /^\/admin\//, /^\/static\//, /^\/healthz$/],
          cleanupOutdatedCaches: true,
          runtimeCaching: [
            {
              urlPattern: ({ url }) =>
                url.pathname.startsWith('/office/') ||
                /^\/assets\/Office3D-.*\.js$/.test(url.pathname),
              handler: 'CacheFirst',
              options: {
                cacheName: 'lumina-os-office-3d',
                expiration: { maxEntries: 80 },
              },
            },
          ],
        },
      }),
    ],
    server: {
      port: 5173,
      // Registry hostname only; Vite refuses other Host headers (DNS rebinding).
      allowedHosts: ['app.os.localhost'],
      proxy: {
        '/api': {
          target: apiTarget,
          // Keeps the browser's Host and Origin, which the API allows and trusts for CSRF.
          changeOrigin: false,
        },
      },
    },
    test: {
      environment: 'jsdom',
      globals: true,
      setupFiles: ['./src/test/setup.ts'],
      testTimeout: 15000,
    },
  };
});
