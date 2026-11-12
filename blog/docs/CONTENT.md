# Posts como archivos

> Última actualización: 2026-10-01

Además de `/write`, un post puede vivir como Markdown en
`content/posts/<idioma>/<slug>.md`, con `<idioma>` = `es` o `en`. Es el camino
para publicar vía PR (por ejemplo, desde la tarea programada de Claude) sin
entrar al blog. Cada post se escribe en **los dos idiomas** (un archivo en
`es/` y otro en `en/`): los posts por archivo no pasan por la traducción
automática de `/write` (ver [`I18N.md`](I18N.md)). Qué revisar para que un post se
indexe bien: [`SEO.md`](SEO.md#checklist-para-un-post-nuevo).

## Cómo llega a la base

- El PR va a `dev` y, con CI en verde, `automerge-dev.yml` lo mergea. Después
  sigue el flujo normal: `dev -> stg` automático y `stg -> main` a mano.
- Al desplegar `main`, `vercel-build` corre `prisma/import-posts.mjs`. Crea los
  posts nuevos y actualiza los que cambiaron, por (idioma, slug). Los previews no
  tocan la base.
- El autor es la cuenta de `ADMIN_EMAIL`, con `status: published`. El resultado
  es el mismo que publicar desde el perfil de la admin.
- El archivo es la fuente de verdad: una edición hecha en el blog sobre un post
  importado se sobrescribe en el siguiente deploy de producción. Los likes,
  guardados y comentarios no se tocan.
- Borrar el archivo no borra el post de la base. Para despublicarlo, hazlo
  desde el blog (y borra también el archivo, o se recrea en el siguiente deploy).
- No hay newsletter automática: se envía a mano desde `/admin#newsletter`.

## Un post, dos archivos

- El **original** es el archivo en el idioma en que se escribió (por defecto,
  español). Su traducción vive en la otra carpeta y declara
  `translationOf: <slug del original>`.
- **Cada idioma tiene su propio slug**, en su idioma, y la ruta pública sale de
  él: `content/posts/es/bienvenida.md` se sirve en `/articulos/bienvenida` y
  `content/posts/en/welcome.md` en `/en/posts/welcome`.
- Likes, guardados y comentarios se comparten entre las dos versiones: viven en
  el original.
- La categoría, la fecha y el destacado van iguales en las dos. La categoría
  siempre es el id en español (`producto`, no `product`).
- **El banner (`cover`) es por idioma:** cada archivo apunta a su propia imagen,
  con el texto del banner en su idioma. O los dos archivos tienen `cover` o
  ninguno (lo valida el test).

## Frontmatter

```
---
title: "Título del post"
date: 2026-10-05
description: "Resumen de 10 a 300 caracteres."
category: "producto"
tags: [terracore, finanzas]
cover: "/images/posts/<slug>/cover.webp"
featured: false
translationOf: slug-del-original
replaces: slug-anterior
---
```

| Campo | Requerido | Regla |
|---|---|---|
| `title` | sí | 3 a 160 caracteres |
| `date` | sí | `AAAA-MM-DD` (se publica a las 12:00 de Colombia) o ISO con hora y zona. Es la fecha de publicación: usa la del día en que se crea el PR |
| `description` | sí | 10 a 300 caracteres |
| `category` | sí | `ia`, `producto`, `diseno`, `desarrollo` o `seguridad`. Una sola: la del tema principal |
| `tags` | no | Hasta 8, de máximo 30 caracteres. `[a, b]` o `a, b`. Traducidos en la versión en inglés |
| `cover` | no | El banner del post: URL `https://` o ruta local `/...`. Distinto en cada idioma (`cover-es.webp` y `cover-en.webp`); si un archivo lo tiene, el otro también. Sin portada se dibuja el arte geométrico (los tres posts migrados ya tienen la suya) |
| `featured` | no | `true` o `false`. Si falta, una actualización no cambia el destacado |
| `translationOf` | solo en la traducción | Slug del original, que debe existir en la otra carpeta |
| `replaces` | no | Slug anterior de este post en la base: se renombra la fila existente (conserva likes y comentarios) en vez de crear otra. Se usó con los 3 posts del sitio anterior |

El slug es el nombre del archivo (`mi-post.md`): minúsculas, números y guiones.
No lo cambies después de publicar (crearía otro post; para renombrar, usa
`replaces`).

El cuerpo es Markdown (GFM) y pasa por `rehype-sanitize`, igual que en `/write`.
Los encabezados `##` y `###` arman la tabla de contenidos.

## Imágenes

- Van en `public/images/posts/<slug>/` (el slug del original), en WebP y
  optimizadas, en el mismo PR que el post.
- Se referencian con ruta local: `![Descripción](/images/posts/<slug>/diagrama.webp)`.
- Las imágenes del cuerpo (capturas, diagramas) son las mismas en las dos
  versiones; solo cambia el texto alternativo, que se traduce. Mientras no
  existan capturas de la interfaz en inglés, las capturas de producto van en
  español en las dos versiones.

### Banners (la imagen principal del post)

- Cada post lleva su banner **en los dos idiomas**: `cover-es.webp` para el post
  en español y `cover-en.webp` para el de inglés, en `public/images/posts/<slug>/`.
  Es la misma composición, con el texto en su idioma.
- Formato: WebP de 1200 x 630, hasta unos 150 KB. Cada archivo apunta al suyo en
  su `cover`.
- Los banners los genera Claude con `scripts/banners/generate.mjs` (ver
  [`scripts/banners/README.md`](../scripts/banners/README.md)): dibuja el arte geométrico del post, escribe el
  titular en los dos idiomas y deja `cover-es.webp` y `cover-en.webp` en la
  carpeta del post, con el `cover` de los dos archivos, todo en el mismo PR.
- Las demás imágenes del post (capturas, diagramas) las pone Valentina en la
  carpeta `blog-w` de Drive, en una subcarpeta por categoría y con el nombre del
  post o del tema; ella le indica a Claude qué carpeta pertenece a qué post.
  Claude las descarga con el conector de Drive, las optimiza a WebP (ancho
  máximo de 1600 px) y las sube a `public/images/posts/<slug>/` en el mismo PR.
  Si falta alguna imagen que el post necesita, Claude lo avisa antes de abrir
  el PR.
- **Posts de otras cuentas (`/write`):** el banner se sube en el editor y se
  guarda como un nombre único por usuario (`<usuario>/cover/<uuid>`). Un banner
  sin texto sirve en los dos idiomas y es lo recomendado. Si el banner lleva
  texto, la persona marca "La portada lleva texto" (`Post.coverHasText`) y el
  editor exige el banner del otro idioma (`Post.coverTranslated`) al enviar el
  post a revisión o publicarlo (un borrador puede quedar incompleto). La
  traducción automática usa ese banner como la portada de la versión traducida
  y, si no hay, usa la misma.

### Estilo base de los banners

Estándar, para que todos los banners se reconozcan como del blog:

- **Paleta del blog:** fondo `#1b1f28` (o claro `#fafafa`), acento azul `#407bff`
  y apoyo `#dee9ff`. Sin sombras.
- **Motivo:** el lado derecho son solo figuras geométricas angulares, planas y
  sin sombras, que simulan el producto del que habla el post (un panel con
  indicadores para TerraCore, una pila de artículos para el blog, un navegador y
  una terminal para un laboratorio de seguridad), en vez de fotos genéricas.
  El lado izquierdo lleva la etiqueta de categoría, el titular y la marca.
- **Texto (si lleva):** un solo titular de hasta 6 palabras, en Inter ExtraBold
  (800), unos 68 px con interletraje -0,035 em. Nada de párrafos. La etiqueta de
  categoría va en mayúsculas, en monoespaciada, con borde azul.
- **Marca:** el logo de Lúmina W, pequeño, en una esquina, solo en los posts de la
  empresa.
- **Zona segura:** 60 px de margen; el titular dentro del 80 % central, para que
  no se corte al compartirlo en redes.
- **Dos idiomas:** la misma composición, cambia solo el texto.

- Las imágenes de `/products` (banner de TerraCore y de OKroot) viven en
  `public/images/products/` y se eligen por idioma en
  `src/i18n/messages/{es,en}/products.ts` (`image`). Para publicar la versión en
  inglés se guarda como `terracore-en.webp` / `okroot-en.webp` y se cambia esa ruta.

## Estructura de un post

Guía editorial, no una regla que el código valide, para quien escriba posts
(incluida la tarea programada de Claude). Sale de los posts existentes
(`welcome`, `terracore`, `forgotten-portal`).

- **Voz:** plural ("nosotros"), cercana, directa, sin filtro corporativo. Sin
  emojis ni rayas largas (em dash).
- **Una sola categoría:** la del tema principal del post. Un post de producto
  que explica una decisión técnica es `producto` o `desarrollo`, según de qué
  trate el grueso.
- **Longitud:** de 800 a 1.500 palabras. Un post técnico de laboratorio o
  tutorial puede llegar a 2.500.
- **Apertura:** 1 a 3 párrafos cortos, sin título, con el problema o el gancho.
  No repite el título ni la descripción.
- **Secciones:** encabezados `##`, con `###` para subpasos. En minúscula salvo
  la primera letra y los nombres propios, **sin punto final**. Arman la tabla de
  contenidos, así que deben poder leerse sueltos.
- **Párrafos:** cortos, de 1 a 4 líneas.
- **Tablas:** solo para comparar o listar herramientas, módulos o datos con las
  mismas columnas. No para texto corrido.
- **Listas:** para pasos o enumeraciones cortas.
- **Imágenes:** WebP optimizadas, con texto alternativo descriptivo, puestas
  justo después del párrafo que las introduce. Una imagen sin función no entra.
- **Código:** bloques con el lenguaje indicado (```bash, ```ts).
- **Cierre:** una sección final con la idea clave o el siguiente paso. Sin
  "en conclusión".
- **Contenido público:** nada del modelo de negocio, precios, clientes ni
  datos internos de TerraCore, OKroot o Lúmina W. Los posts de producto hablan
  de qué hace y cómo se construyó, no de cómo se vende.

## Validación

`src/lib/post-file.test.ts` valida en CI cada archivo de `content/posts/es` y
`content/posts/en` (frontmatter, categoría, fecha, portada), que cada
`translationOf` apunte a un original que existe y que cada imagen o video local
exista en `public/`. Un post inválido no pasa el PR, así no rompe el deploy de
producción: si el importador encuentra un archivo inválido, falla el deploy.
