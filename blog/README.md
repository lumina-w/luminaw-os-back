# Blog W

> Última actualización: 2026-10-01

Blog oficial de [Lúmina W](https://luminaw.co), studio de software en Medellín,
Colombia, en [blog.luminaw.co](https://blog.luminaw.co). Habla de IA, diseño y
desarrollo de producto, en español e inglés.

Tiene comunidad: cuentas, likes, guardados, comentarios, perfiles y follow.
Cualquier cuenta escribe posts, pero solo se publican cuando la admin los
aprueba.

## Stack

- Next.js 15 (App Router), React 19 y TypeScript.
- Prisma con PostgreSQL en Supabase.
- NextAuth: correo y contraseña, Google, GitHub y LinkedIn.
- CSS del design system en `globals.css` más Tailwind CSS 4 sin preflight.
- Supabase Storage para imágenes y Brevo para correo.
- Vercel para el despliegue.

El detalle de cada pieza está en [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

## Requisitos

- Node.js 20 o superior y npm.
- Una base PostgreSQL (Supabase o una local) para `DATABASE_URL` y `DIRECT_URL`.

## Primeros pasos

Clona el repositorio e instala las dependencias (el `postinstall` genera el
cliente de Prisma):

```bash
git clone https://github.com/lumina-w/blog-w.git
cd blog-w
npm install
```

### Variables de entorno

Copia la plantilla y completa los valores:

```bash
cp .env.local.example .env.local
```

`.env.local` no se versiona. La plantilla tiene un comentario por variable
con el panel donde se obtiene. Los grupos:

- **Base de datos:** `DATABASE_URL` y `DIRECT_URL`. Son las únicas que el sitio
  necesita para arrancar.
- **Autenticación:** `NEXTAUTH_SECRET`, `NEXTAUTH_URL` y `ADMIN_EMAIL`, más las
  credenciales de los proveedores OAuth que quieras activar.
- **Correo (Brevo):** clave de API, remitentes y listas de la newsletter.
- **Traducción automática (Anthropic):** clave y modelo opcional.
- **Analítica y moderación:** id de GA4, Vercel Analytics y reglas de moderación.
- **Imágenes (Supabase Storage):** URL del proyecto, service role key y bucket.

Qué hace cada variable, si es obligatoria y qué pasa si falta:
[`docs/ENVIRONMENT.md`](docs/ENVIRONMENT.md).

### Base de datos

```bash
npx prisma generate               # cliente de Prisma (también corre en npm install)
npx prisma migrate dev            # aplica las migraciones a tu base
node prisma/import-posts.mjs      # importa los posts de content/posts (necesita ADMIN_EMAIL)
```

Más sobre migraciones, conexiones e importador en
[`docs/DATABASE.md`](docs/DATABASE.md).

### Correr el sitio

```bash
npm run dev
```

Abre `http://localhost:3000`. Todas las páginas consultan la base, así que sin
`DATABASE_URL` válida el sitio responde 500.

## Scripts

| Comando | Acción |
|---|---|
| `npm run dev` | Servidor de desarrollo en `localhost:3000` |
| `npm run build` | Build de producción (no toca la base) |
| `npm run start` | Sirve el build de producción |
| `npm run lint` | ESLint |
| `npm test` | Tests unitarios (vitest) |
| `npm run test:watch` | Vitest en modo watch |
| `npx prisma generate` | Regenera el cliente de Prisma |
| `npx prisma migrate dev --name <descripcion>` | Crea y aplica una migración en desarrollo |
| `npx prisma migrate deploy` | Aplica las migraciones existentes |
| `node prisma/import-posts.mjs` | Sincroniza `content/posts` con la base |

`vercel-build` lo usa Vercel en lugar de `build`: ver
[`docs/DEPLOY.md`](docs/DEPLOY.md).

## Estructura del repositorio

```
.
├── src/
│   ├── app/                  # rutas del App Router (nombres internos en inglés)
│   │   ├── api/              # API routes: posts, comments, likes, upload, locale...
│   │   ├── admin/            # panel de la admin y server actions
│   │   ├── auth/             # signin, register, verify, forgot, reset, invite
│   │   ├── posts/, category/, profile/, search/, products/
│   │   ├── write/, me/, notifications/, privacy/, terms/
│   │   └── feed.xml/, sitemap.ts, robots.ts
│   ├── components/           # Nav, Footer, PostCard, Comments, PostEditor, ConfirmDialog...
│   │   ├── article/          # acciones, tabla de contenidos, comentarios y toast del artículo
│   │   └── auth/             # formularios de acceso y botones OAuth
│   ├── i18n/                 # idiomas: rutas, helpers, seo y textos en messages/{es,en}/
│   ├── lib/                  # lógica del servidor: auth, session, db, posts, rate-limit,
│   │                         # security-headers, seo, brevo, storage, translate...
│   ├── styles/globals.css    # tokens y estilos del design system
│   ├── types/                # tipos de NextAuth
│   └── middleware.ts         # idioma, rutas traducidas y CSP con nonce
├── prisma/
│   ├── schema.prisma         # modelos de la base
│   ├── migrations/           # historial (no se edita a mano)
│   ├── import-posts.mjs      # sincroniza content/posts con la base
│   └── post-file.mjs         # lectura y validación de esos archivos
├── content/posts/{es,en}/    # posts como Markdown, uno por idioma
├── docs/                     # documentación técnica (ver índice abajo)
├── scripts/banners/          # generador de banners de los posts
├── public/
│   ├── brand/                # logo y favicon
│   ├── images/               # banners, productos y imágenes de los posts
│   ├── videos/               # video del post de TerraCore
│   ├── icons/                # iconos de interfaz
│   └── llms.txt              # guía para modelos de lenguaje (se edita a mano)
├── .github/workflows/        # CI, promociones y automatización
├── .claude/                  # flujo de git compartido para agentes
├── next.config.ts            # cabeceras, redirecciones e imágenes remotas
├── tailwind.config.ts        # solo `content`: el tema vive en globals.css
├── vitest.config.ts          # configuración de tests
└── package.json
```

## Documentación

Archivos de la raíz:

- [`CLAUDE.md`](CLAUDE.md): reglas para agentes, comandos, flujo de PR y deploy.
- [`AGENTS.md`](AGENTS.md): guía para agentes distintos de Claude Code.
- [`DESIGN.md`](DESIGN.md): tokens, componentes y voz del design system.
- [`ROADMAP.md`](ROADMAP.md): lo hecho y lo pendiente.

Carpeta [`docs/`](docs/):

- [`ARCHITECTURE.md`](docs/ARCHITECTURE.md): rutas, capas, auth, publicación y demás funciones.
- [`DATABASE.md`](docs/DATABASE.md): modelos, conexiones y migraciones.
- [`API.md`](docs/API.md): rutas HTTP y server actions.
- [`SECURITY.md`](docs/SECURITY.md): mecanismos, límites de frecuencia y riesgos aceptados.
- [`ENVIRONMENT.md`](docs/ENVIRONMENT.md): variables de entorno.
- [`DEPLOY.md`](docs/DEPLOY.md): Vercel, ramas, runners de CI y checklist de producción.
- [`TESTING.md`](docs/TESTING.md): tests, base de pruebas y prueba de extremo a extremo.
- [`RELEASING.md`](docs/RELEASING.md): versiones, tags y releases.
- [`CHANGELOG.md`](docs/CHANGELOG.md): cambios por versión.
- [`SEO.md`](docs/SEO.md): SEO y GEO.
- [`ACCESSIBILITY.md`](docs/ACCESSIBILITY.md): accesibilidad y pendientes.
- [`I18N.md`](docs/I18N.md): español e inglés.
- [`CONTENT.md`](docs/CONTENT.md): posts como archivos, imágenes y banners.
- [`scripts/banners/README.md`](scripts/banners/README.md): el generador de banners.

## Contribuir

Todo cambio pasa por un PR contra `dev`; nunca se hace push directo a `dev`,
`stg` ni `main`. Antes de abrirlo, `npm run build`, `npm run lint` y `npm test`
tienen que pasar.

- Ramas, commits, PR y promociones: sección Git de [`CLAUDE.md`](CLAUDE.md#git)
  y [`.claude/shared-git-flow.md`](.claude/shared-git-flow.md).
- Versiones y releases: [`docs/RELEASING.md`](docs/RELEASING.md).
- Pruebas: [`docs/TESTING.md`](docs/TESTING.md).
- Si tu cambio toca un archivo documentado, actualiza ese `.md` y su fecha en el
  mismo PR.

## Licencia

Privado. Todos los derechos reservados por Lúmina W.

## Contacto

[luminaw.co](https://luminaw.co) · contact@luminaw.co · [WhatsApp](https://wa.me/573108283088)
