# Roadmap: Blog Lúmina W

> Última actualización: 2026-10-02

Lo hecho y lo pendiente del blog. El detalle de cada cambio vive en
[`docs/CHANGELOG.md`](docs/CHANGELOG.md); aquí solo van las prioridades.

## Contents

<!-- toc -->
- [Fase 1: MVP (hecha, septiembre 2026)](#fase-1-mvp-hecha-septiembre-2026)
- [Fase 2: Idiomas, descubrimiento y calidad (hecha en gran parte, octubre 2026)](#fase-2-idiomas-descubrimiento-y-calidad-hecha-en-gran-parte-octubre-2026)
- [Pendientes](#pendientes)
- [Fase 3: Automatización (diciembre 2026 en adelante)](#fase-3-automatización-diciembre-2026-en-adelante)
- [Fase 4: Monetización (opcional, T2 2027 en adelante)](#fase-4-monetización-opcional-t2-2027-en-adelante)
- [Backlog](#backlog)
- [Riesgos](#riesgos)
- [Métricas a seguir](#métricas-a-seguir)
- [Engineering standards adoption (audit 2026-12-07)](#engineering-standards-adoption-audit-2026-12-07)
  - [1. Agent and git flow text](#1-agent-and-git-flow-text)
  - [2. Enforcement layers](#2-enforcement-layers)
  - [3. Path standard](#3-path-standard)
  - [4. Pull request flow into dev](#4-pull-request-flow-into-dev)
  - [5. Promotion and release](#5-promotion-and-release)
  - [7. Container dependencies](#7-container-dependencies)
  - [8. AI agents](#8-ai-agents)
  - [10. Environment and API reference](#10-environment-and-api-reference)
  - [Documentation standard](#documentation-standard)
  - [Security testing](#security-testing)
  - [React design system](#react-design-system)
<!-- tocstop -->

## Fase 1: MVP (hecha, septiembre 2026)

Meta: blog con comunidad, publicación curada y el diseño nuevo.

- [x] Posts en Markdown (escribir, editar, borrar) con aprobación de la admin
- [x] Cuentas: correo y contraseña verificados por Brevo, Google, GitHub, LinkedIn e invitaciones
- [x] Likes, guardados y compartir (WhatsApp, Facebook, X, LinkedIn, Instagram por el menú nativo)
- [x] Comentarios con hilos y respuestas
- [x] Perfiles públicos con follow y bio
- [x] Notificaciones dentro del blog
- [x] Búsqueda (⌘K y `/search`), categorías, feed RSS, sitemap, robots y suscripción a la newsletter
- [x] Moderación de comentarios (retención automática y cola en `/admin`) y límite de frecuencia en cada acción que escribe o envía correo
- [x] Panel de la admin: aprobar o devolver posts, destacado, invitaciones
- [x] Gestión de usuarios en `/admin/users`: buscar, suspender, reactivar y eliminar
- [x] Posts del sitio anterior (Astro) migrados, hoy importados desde `content/posts`
- [x] Subida de imágenes a Supabase Storage para portadas, cuerpo y fotos de perfil
- [x] Envío de la newsletter desde `/admin` (prueba, confirmación y protección contra reenvío)
- [x] Paginación en el home y las categorías
- [x] Política de privacidad y términos
- [x] Cambiar o restablecer la contraseña cierra las demás sesiones
- [x] Tests unitarios (vitest) en CI

## Fase 2: Idiomas, descubrimiento y calidad (hecha en gran parte, octubre 2026)

- [x] Español e inglés: rutas traducidas, textos, correos y notificaciones ([`docs/I18N.md`](docs/I18N.md))
- [x] Traducción automática de posts al publicarse, con reintento manual desde `/admin`
- [x] Página de productos (TerraCore y OKroot)
- [x] Google Analytics 4 con consentimiento de cookies, y atribución UTM hacia los productos
- [x] Banners y portadas reales para los posts migrados, con generador (`scripts/banners`)
- [x] Compresión y optimización de imágenes al subirlas (WebP, límites por dimensión)
- [x] Orden "popular" en las categorías
- [x] Auditoría de seguridad: CSP con nonce, cabeceras, verificación de origen, límites nuevos
- [x] Auditoría de SEO y GEO: metadata, hreflang, JSON-LD, `llms.txt`, robots para crawlers de IA
- [x] Auditoría de accesibilidad: saltar al contenido, menús con teclado, diálogo con foco atrapado

## Pendientes

Necesitan a la dueña (decisión o contenido):

- [ ] Revisar con asesoría legal el texto de la política de privacidad y los términos
- [ ] Decidir los cambios de contraste que alteran el diseño ([`docs/ACCESSIBILITY.md`](docs/ACCESSIBILITY.md))
- [ ] Lanzar el workflow `Release` con la versión 1.0.0 cuando el PR de preparación esté en `main` ([`docs/RELEASING.md`](docs/RELEASING.md))
- [ ] Definir el procedimiento de respaldo de la base (depende del plan de Supabase)
- [ ] Decidir si el blog será una PWA. Hoy no tiene manifest, service worker ni uso sin conexión, y el portafolio de wavival.dev dejó de presentarlo como PWA. La CSP ya permite `manifest-src` y `worker-src` sin que nada los use
- [ ] Texto legal frente al código: la política de privacidad no menciona la cookie `lang` (se guarda un año y no depende del consentimiento), llama "rol" al campo que en el esquema es `headline`, y no dice cuánto se conserva la IP (se guarda en `RateLimit.key` y se purga de forma probabilística un día después de vencer la ventana). Revisarlo junto con la asesoría legal
- [ ] Página de productos: el texto dice que TerraCore y OKroot "funcionan sin conexión" y que OKroot no exige registro. Verificarlo contra el código de cada producto antes de mantenerlo (el escáner de OKroot necesita servidor, ver `okroot-docs`)

Desarrollo:

- [ ] Posts relacionados por tags
- [ ] Eliminar la propia cuenta y cambiar el correo desde `/me`
- [ ] Reportar un comentario
- [ ] Borrar el archivo anterior de Storage al reemplazar una imagen
- [ ] Alojar las fuentes de Fontshare en el propio sitio
- [ ] Monitoreo de errores
- [ ] Línea base de rendimiento (activar `NEXT_PUBLIC_VERCEL_ANALYTICS` y Web Analytics en Vercel)
- [ ] Prueba de extremo a extremo automatizada en CI (hoy se corre a mano, ver [`docs/TESTING.md`](docs/TESTING.md))
- [ ] Riesgos de seguridad aceptados o pendientes ([`docs/SECURITY.md`](docs/SECURITY.md))
- [ ] Crear una página "Sobre" (hoy no existe; solo hay la tarjeta del autor en cada artículo y la página de productos)
- [ ] Quitar de la CSP `manifest-src` y `worker-src` si se decide no ser PWA, o añadir el manifest y el service worker si se decide serlo
- [ ] Documentar en `docs/ENVIRONMENT.md` las variables del generador de portadas (`CHROME_PATH`, `PLAYWRIGHT_BROWSERS_PATH`) y que `playwright-core` no es una dependencia del proyecto
- [ ] Aclarar en el Backlog que los videos propios (`<video>`) ya funcionan; lo pendiente son los embebidos de YouTube y Loom

## Fase 3: Automatización (diciembre 2026 en adelante)

Meta: reducir la fricción de publicar. Valentina publica 2 veces por semana con
poco esfuerzo.

- [ ] Generación de borradores con la API de Claude y n8n (T1 2027)
- [ ] Programación automática de publicaciones con n8n (T1 2027)
- [ ] Compartir en redes (X, LinkedIn) con n8n y Brevo (T1 2027)
- [ ] Panel de analítica con Vercel Analytics y datos propios (T1 2027)

## Fase 4: Monetización (opcional, T2 2027 en adelante)

Modelos posibles: patrocinio y niveles de pago, enlaces de afiliado, oferta de
consultoría y beneficios para quienes apoyan. Se decide cuando TerraCore tenga
clientes.

## Backlog

- [ ] Modo oscuro
- [ ] Votos en comentarios
- [ ] Hashtags
- [ ] Menciones `@` en comentarios
- [ ] Series o capítulos de posts
- [ ] Encuestas en posts
- [ ] Videos embebidos (YouTube, Loom)

## Riesgos

- **Poca participación tras el lanzamiento** (impacto alto): sembrar contenido y buscar comunidad.
- **Spam o toxicidad en comentarios** (impacto medio): solo comentan cuentas con sesión, hay retención automática, cola de la admin y límites de frecuencia.
- **Capacidad de Supabase** (impacto bajo): vigilar el uso y subir de plan si hace falta.
- **Problemas de OAuth, como la rotación de tokens** (impacto medio): probar con regularidad. Solo se aceptan correos verificados por el proveedor, y eso es lo que hace seguro `allowDangerousEmailAccountLinking`.

## Métricas a seguir

- Usuarios activos por semana
- Posts publicados por mes
- Comentarios por post
- Suscripciones a la newsletter
- Entrega de correos (Brevo)
- Velocidad de página (Vercel Analytics)
- Retención a 30 días

## Engineering standards adoption (audit 2026-12-07)

Read-only audit of this repository against engineering-standards v1.14.1, taken on 2026-12-08 (UTC). Each item is a gap to close, normally through the repository's `Adopt engineering-standards` issue. Branch protection details (reviews, admins, push allowlist) could not be read and are not listed.

### 1. Agent and git flow text

- [ ] `CLAUDE.md` imports `@.agents/agent-standard.md` (line 10) and the git flow (line 55) but not `@AGENTS.md`.

### 2. Enforcement layers

- [ ] Layer 1 not installable: no `@lumina-w/dev-standards` in `package.json`, no devcontainer installer.

### 3. Path standard

- [ ] `eslint.config.mjs` has no `no-restricted-imports` rule.

### 4. Pull request flow into dev

- [ ] `dev-standards-ref: v0.6.0` (no `release` scope).
- [ ] `validate-pr-base.yml` missing `auto_merge_enabled`.
- [ ] CI local on the host (`Lint & build`: lint, test, build with Node 20 hard-coded), not inside a `dev` image (no Dockerfile).
- [ ] gitleaks only on PR.
- [ ] Claude Code Review fails on bot PRs: 7/7 failures on head `dev`; promotion PR #181 BLOCKED.

### 5. Promotion and release

- [ ] `release.yml` is the legacy manual `shared-release.yml` (`workflow_dispatch`, `changelog-path: docs/CHANGELOG.md`); 1.12.0 asks to replace it with `shared-release-flow.yml` on push to `stg`/`main`. Only tag `v1.0.0`.

### 7. Container dependencies

- [ ] No `Dockerfile`, `.dockerignore` or devcontainer; `package-lock.json` instead of `pnpm-lock.yaml`; Vercel builds itself (`vercel-build` script) instead of `--prebuilt` from a `build` stage.

### 8. AI agents

- [ ] Adoption issue #171: 8 sections pending, no agent PR in flight.

### 10. Environment and API reference

- [ ] `.env.local.example` instead of the required `.env.example`. Port 3000 (default `next dev`) OK.
- [ ] API reference: `/api/openapi.json` served with access control (`src/app/api/openapi.json/route.ts`, `src/lib/openapi/access.ts`) but the document is built in `src/lib/openapi/document.ts`; no committed `openapi.yaml` (standard section 6).

### Documentation standard

- [ ] Missing required files: `SECURITY.md`, `CONTRIBUTING.md`, `CHANGELOG.md` (exists only as `docs/CHANGELOG.md`), `LICENSE`.
- [ ] `README.md` opens `# Blog W` (expected `# Lúmina W Blog`) and does not repeat the description; sections do not follow the template.
- [ ] `README.md`, `AGENTS.md` and `CLAUDE.md` are in Spanish (standard: English); `AGENTS.md` lacks the template sections; `CLAUDE.md` (179 lines) holds commands, deploy and process.
- [ ] Table of contents missing in 38 files (`README.md`, `AGENTS.md`, `CLAUDE.md`, `DESIGN.md`, `ROADMAP.md`, all `docs/*.md`, 20 posts under `content/posts/`; posts may deserve an `exclude`).
- [ ] No `shared-docs-check.yml` caller; `docs_check.py` 67 errors.

### Security testing

- [ ] No DAST passive baseline against `https://blog.luminaw.co`.

### React design system

- [ ] No `@lumina-w/w-ui`; own `src/styles/globals.css` (1906 lines).
