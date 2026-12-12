# SEO y GEO

> Última actualización: 2026-10-01

Cómo se hace visible el blog para buscadores (SEO) y para sistemas de IA que
resumen y citan contenido (GEO). Los idiomas y las rutas traducidas están en
[`I18N.md`](I18N.md).

## URL base

`SITE_URL` (`src/lib/site.ts`) sale de `NEXTAUTH_URL` sin barra final, con
`https://blog.luminaw.co` como respaldo. Todas las URLs absolutas (canonical,
sitemap, robots, feeds, JSON-LD) parten de ahí, así que en producción
`NEXTAUTH_URL` debe ser la URL pública. Es una constante que se evalúa al cargar
el módulo, es decir, al compilar y al arrancar el servidor.

## Metadata por página

Cada página arma su `generateMetadata` con
`localizedMetadata(locale, internalPath, paths?)` (`src/i18n/seo.ts`). Devuelve:

- **Canonical** en el idioma de la página.
- **hreflang** hacia cada versión (`es`, `en`) más `x-default` (la versión en
  español, o la actual si no existe). Un post, cuyo slug cambia de idioma, pasa
  `paths` con la ruta interna de cada versión publicada.
- **Open Graph:** `url`, `siteName`, `type`, `locale` (`es_CO` o `en_US`),
  `alternateLocale` e imagen.
- **Twitter:** tarjeta `summary_large_image`.
- El enlace de autodescubrimiento del feed RSS.

El `openGraph` y el `alternates` de una página reemplazan a los del layout, por
eso se repiten. El layout (`src/app/layout.tsx`) define el título con plantilla
(`%s · Blog W`), la descripción por idioma, `metadataBase` e imagen por defecto.

**Imagen para compartir.** Un post usa su portada; el resto, `og-default.jpg`
(`public/images/og-default.jpg`, 1200 x 675, unos 80 KB: WhatsApp descarta las
imágenes pesadas). Un post de tipo `article` agrega fechas de publicación y
modificación, autoría, sección y tags.

**`noindex`.** Llevan `robots: { index: false }` las páginas privadas o sin valor
para buscadores: acceso (`/auth/*`), cuenta, editor, notificaciones, `/search`,
`/admin` y `/admin/users`, un post que no está publicado, un perfil o categoría
que no existen y la página 404.

## Sitemap

`/sitemap.xml` (`src/app/sitemap.ts`, dinámico) incluye home, categorías,
`/products`, `/privacy`, `/terms`, los posts publicados y las autoras con posts.
Cada página tiene una entrada por idioma con `alternates.languages` (hreflang y
`x-default`). `lastModified` solo se pone cuando es real: la fecha de edición del
post, la del post más reciente de un listado o la de la cuenta; si no se
conoce, se omite en vez de inventarla.

## Robots

`/robots.txt` (`src/app/robots.ts`) bloquea `/api/` y las rutas privadas
(`/admin`, `/me`, `/write`, `/notifications`, `/auth/`, `/search`) en la ruta de
cada idioma, y apunta al sitemap. Hay un grupo para `*` y otro con política
explícita para 17 crawlers de IA (`AI_CRAWLERS` en `src/lib/seo.ts`):
`GPTBot`, `OAI-SearchBot`, `ChatGPT-User`, `ClaudeBot`, `Claude-User`,
`Claude-SearchBot`, `anthropic-ai`, `PerplexityBot`, `Perplexity-User`,
`Google-Extended`, `Applebot-Extended`, `Meta-ExternalAgent`, `Amazonbot`,
`CCBot`, `cohere-ai`, `DuckAssistBot` y `MistralAI-User`. Pueden leer, indexar y
citar lo público; lo privado, no. Cada grupo repite el `disallow` porque un
grupo con nombre propio ignora el de `*`. No hay `public/robots.txt`: chocaría
con `robots.ts`.

## llms.txt

`public/llms.txt` es un archivo estático que describe el blog para modelos de
lenguaje: qué es, idiomas, secciones, categorías, descubrimiento y política de
citación. **Se edita a mano** cuando cambian las categorías o las rutas.
`src/lib/llms.test.ts` lo valida: formato (H1 y resumen), enlaces al sitemap, los
dos feeds y robots, cada categoría en los dos idiomas y que toda ruta de página
sea una ruta pública que el middleware reconoce.

## Feeds RSS

`/feed.xml` (español) y `/en/feed.xml` (inglés): los 30 posts más recientes de
ese idioma. La ruta es `src/app/feed.xml/route.ts` (el middleware reescribe el
feed en inglés con `x-lang=en`) y el XML lo arma `src/lib/feed.ts`, con el
idioma BCP 47 del canal (`es-CO` o `en`). Cache-Control:
`s-maxage=3600, stale-while-revalidate=86400`.

## Datos estructurados (JSON-LD)

Se pintan con el componente `JsonLd`, que escapa `<`. Los generadores puros están
en `src/lib/seo.ts`.

| Página | Tipos |
|---|---|
| Todas (layout) | `Organization` y `WebSite` (con `SearchAction`) |
| Home | `Blog` |
| Post | `BlogPosting` (con `workTranslation` o `translationOfWork` si hay otra versión) y `BreadcrumbList` |
| Categoría | `CollectionPage` y `BreadcrumbList` |
| Perfil | `ProfilePage` con `Person` y `BreadcrumbList` |

Solo URLs `https` absolutas entran como `image` o `sameAs`.

## Cómo validar

- [Rich Results Test](https://search.google.com/test/rich-results) y
  [Schema Markup Validator](https://validator.schema.org) con la URL de un post.
- Google Search Console: enviar `/sitemap.xml` y revisar cobertura y hreflang.
- Abrir `/robots.txt`, `/sitemap.xml`, `/llms.txt`, `/feed.xml` y `/en/feed.xml`.
- Compartir un post en un depurador de Open Graph (Facebook, LinkedIn) para ver
  la vista previa.
- Los tests `src/lib/seo.test.ts`, `src/i18n/seo.test.ts`, `src/lib/feed.test.ts`
  y `src/lib/llms.test.ts` cubren las piezas puras.

## Checklist para un post nuevo

- Título de 3 a 160 caracteres y descripción de 10 a 300. La
  descripción debe resumir el post, no repetir el título; los buscadores suelen
  mostrar unos 160 caracteres.
- Una categoría válida y tags relevantes (hasta 8).
- Portada por idioma, de menos de unos 150 KB, con texto alternativo en las
  imágenes del cuerpo ([`CONTENT.md`](CONTENT.md)).
- Versión en los dos idiomas, cada una con su slug, para que hreflang funcione.
- Encabezados `##` y `###` ordenados: arman la tabla de contenidos.
- Tras publicar, abrir el post en los dos idiomas y comprobar canonical y
  hreflang en el código fuente.
