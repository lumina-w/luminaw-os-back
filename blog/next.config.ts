import type { NextConfig } from 'next';

import { API_DOCS_CSP, LOCKED_CSP, STATIC_SECURITY_HEADERS } from './src/lib/security-headers';

const supabaseHost = process.env.SUPABASE_URL
  ? new URL(process.env.SUPABASE_URL).hostname
  : undefined;

// Posts del sitio anterior en Astro (/<slug>) y de la primera versión en Next
// (/posts/<slug>): su contenido era en español, así que van a la versión en
// español, que ahora tiene el slug traducido. El resto de URLs anteriores a los
// idiomas (/posts/x, /category/ai...) las redirige el middleware.
const LEGACY_POSTS: Record<string, string> = {
  welcome: 'bienvenida',
  terracore: 'terracore',
  'forgotten-portal-pentesting-dockerlabs': 'portal-olvidado-pentesting-dockerlabs',
};

const nextConfig: NextConfig = {
  // Next no suma `X-Powered-By` y el middleware pone la CSP de las páginas
  // (con nonce); aquí van las cabeceras fijas para todo y la CSP cerrada de lo
  // que no es una página.
  poweredByHeader: false,
  // `/api/docs/assets/[file]` reads Swagger UI from node_modules at runtime.
  outputFileTracingIncludes: {
    '/api/docs/**': [
      './node_modules/swagger-ui-dist/swagger-ui.css',
      './node_modules/swagger-ui-dist/swagger-ui-bundle.js',
    ],
  },
  async headers() {
    return [
      { source: '/:path*', headers: STATIC_SECURITY_HEADERS },
      {
        source: '/api/:path*',
        headers: [
          { key: 'Content-Security-Policy', value: LOCKED_CSP },
          // Respuestas por sesión: ni el navegador ni un proxy las guardan.
          { key: 'Cache-Control', value: 'private, no-store' },
        ],
      },
      // Swagger UI (admin only): listed after `/api/:path*` so its CSP replaces the locked one.
      { source: '/api/docs', headers: [{ key: 'Content-Security-Policy', value: API_DOCS_CSP }] },
      // Estáticos de public/: los nombres no llevan hash, así que no son
      // `immutable`; un día en el navegador y una semana revalidando en la CDN.
      ...['images', 'videos', 'brand', 'icons'].map((dir) => ({
        source: `/${dir}/:path*`,
        headers: [{ key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=604800' }],
      })),
    ];
  },
  async redirects() {
    return Object.entries(LEGACY_POSTS).flatMap(([oldSlug, slug]) => [
      { source: `/${oldSlug}`, destination: `/articulos/${slug}`, permanent: true },
      ...(oldSlug === slug ? [] : [{ source: `/posts/${oldSlug}`, destination: `/articulos/${slug}`, permanent: true }]),
    ]);
  },
  images: {
    remotePatterns: [
      ...(supabaseHost
        ? [{ protocol: 'https' as const, hostname: supabaseHost }]
        : []),
      { protocol: 'https', hostname: 'avatars.githubusercontent.com' },
      { protocol: 'https', hostname: 'lh3.googleusercontent.com' },
    ],
  },
};

export default nextConfig;
