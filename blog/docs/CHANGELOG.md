# Registro de cambios

> Última actualización: 2026-10-03

Todos los cambios relevantes del blog. El formato sigue
[Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/) y el versionado,
[Versionado Semántico](https://semver.org/lang/es/) ([`RELEASING.md`](RELEASING.md)).

Las versiones se etiquetan con el workflow `Release` ([`RELEASING.md`](RELEASING.md)).
La primera es la 1.0.0.

## [Sin publicar]

### Documentación

- `ROADMAP.md`: pendientes que salieron de una auditoría contra el código (PWA, texto legal, página de productos, página "Sobre", CSP y variables del generador de portadas).

## [1.0.0] - 2026-10-02

Primera versión etiquetada: el blog en producción más la auditoría de seguridad,
SEO, accesibilidad y rendimiento, y la reestructuración de la documentación.

### Seguridad

- Cabeceras de seguridad en todas las respuestas (HSTS, `nosniff`, `X-Frame-Options`,
  `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`) y
  `X-Powered-By` desactivado.
- CSP con nonce por request, generada en el middleware, sin `'unsafe-inline'` en
  `script-src`. Las rutas `/api/*` llevan una CSP cerrada y
  `Cache-Control: private, no-store`.
- Verificación de origen en todas las rutas de `/api` que mutan, salvo
  `/api/auth/*`: una petición de otro sitio responde `403`.
- Límites de frecuencia nuevos: activar cuenta (`verifyEmail`), restablecer
  contraseña (`resetPassword`), actualizar el perfil, retraducir un post y los
  `DELETE` de posts, comentarios, likes, guardados y follows (`remove`).
- El limitador bloquea en vez de dejar pasar cuando su tabla falla, en las
  acciones de credenciales y tokens (`failClosed`).
- La IP del cliente solo se acepta si es una IP válida; sin ella se agrupa por una
  huella de `user-agent` y `accept-language`, en vez de un cubo global.
- El registro de un correo que ya tiene cuenta responde igual que uno nuevo.
- El token y la contraseña al activar la cuenta, y el token al restablecer, se
  recortan a un largo máximo antes de procesarlos.
- Dependencias: overrides de `postcss` (dentro de `next`) y `deepmerge-ts` para
  dejar `npm audit` de producción en 0.

### SEO y GEO

- Metadata por página con canonical, hreflang (`es`, `en` y `x-default`), Open
  Graph y Twitter (`localizedMetadata`), y `noindex` en las páginas privadas.
- Datos estructurados JSON-LD: `Organization` y `WebSite` en el layout, `Blog` en
  el home, `BlogPosting` y `BreadcrumbList` en los posts, `CollectionPage` en las
  categorías y `ProfilePage` con `Person` en los perfiles.
- Sitemap con alternativas por idioma y `lastModified` real.
- `robots.txt` con política explícita para 17 crawlers de IA.
- `public/llms.txt`, validado por un test.
- Feed RSS por idioma (`/feed.xml` y `/en/feed.xml`), armado en `src/lib/feed.ts`.
- Página 404 con `noindex`.

### Accesibilidad

- Enlace "Saltar al contenido" y `<main>` con foco programático.
- Menús desplegables con teclado (`useMenu`): flechas, Inicio, Fin, Esc y Tab.
- `ConfirmDialog` como `alertdialog` con el foco atrapado y cierre con Esc.
- Regiones `aria-live` en avisos, búsqueda y newsletter.
- Las fotos de perfil son decorativas (`alt` vacío) porque el nombre va al lado.

### Rendimiento

- Las portadas locales y el logo pasan por `next/image` (redimensionadas y en
  formatos modernos); la imagen principal de cada página se carga con prioridad.
- Imágenes y videos con carga diferida y dimensiones declaradas.
- `Cache-Control` para `/images`, `/videos`, `/brand` y `/icons`.

### Documentación

- Reestructuración: `README.md` y `CLAUDE.md` quedan delgados y el detalle pasa a
  `docs/`. Cada dato vive en un solo archivo.
- Nuevos: `docs/ARCHITECTURE.md`, `DATABASE.md`, `SECURITY.md`, `ENVIRONMENT.md`,
  `DEPLOY.md`, `TESTING.md`, `RELEASING.md`, `SEO.md`, `ACCESSIBILITY.md` y este
  archivo.
- Actualizados: `API.md`, `CONTENT.md`, `I18N.md`, `DESIGN.md`, `ROADMAP.md`
  (ahora en español), `AGENTS.md`, `scripts/banners/README.md` y
  `.env.local.example`.
- Eliminado `.claude/CHECKPOINT.md`, obsoleto: su checklist de producción vigente
  pasó a `DEPLOY.md`.
- Todos los `.md` llevan la fecha de última actualización y `CLAUDE.md` exige
  actualizarlos en cada PR.

### Releases

- Workflow `Release` (`.github/workflows/release.yml`): crea el tag y el release de
  una versión llamando a `shared-release.yml` de `lumina-w/agents`. Comprueba la
  versión, `package.json` y la sección del changelog antes de crear nada, y
  tiene modo `dry-run`.
- `package.json` pasa de `0.1.0` a `1.0.0`.
