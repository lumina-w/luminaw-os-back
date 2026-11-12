# Design System: Blog W

> Última actualización: 2026-10-01

Tokens y componentes del blog. El diseño viene del handoff de Claude Design
(proyecto "Blog W", `blog/index.html` y sus archivos) y se porta al pixel: las
clases del prototipo (`.nav`, `.post-card`, `.prose`, `.filterbar`...) viven tal
cual en `src/styles/globals.css`. Los tokens base son los de
`design/colors_and_type.css` del mismo handoff (sistema "sobrio, casi cuadrado,
editorial").

## Dirección

- Bordes de 1px como sistema de jerarquía. **Cero sombras.**
- Radios casi cuadrados: `0 / 2 / 4px`. El círculo (`999px`) es solo para
  avatares.
- El azul es solo acción: CTAs, links, foco, chips de marca y micro-acentos.
- Nav y footer siempre sobre `--brand-dark`; el resto en claro.
- Detalle geométrico angular (riff del logo) como único elemento decorativo:
  los covers.
- Sin emojis. Unicode como acento solo para `→`, `↗` y `⌘K`.

## Color

| Token | Hex | Uso |
|---|---|---|
| `--brand-blue` | `#407bff` | CTAs, links, chips, progreso de lectura |
| `--brand-dark` | `#1b1f28` | Nav, footer, newsletter, bloques de código |
| `--brand-light` | `#dee9ff` | Acento secundario sobre oscuro |
| `--bg-page` | `#fafafa` | Fondo de página |
| `--bg-card` | `#ffffff` | Tarjetas, formularios |
| `--bg-soft` | `#f4f4f5` | Hover de tarjetas, chips, código en línea |
| `--text-primary` | `#0f0f12` | Texto principal |
| `--text-muted` | `#5b5f66` | Texto secundario |
| `--text-faint` | `#8a8e95` | Metadatos, etiquetas mono |
| `--accent-link` | `#1e90ff` | Links |
| `--accent-hover` | `#1a7fe0` | Hover de links y botón primario |
| `--border-base` | `#e6e6e8` | Bordes de 1px |
| `--border-strong` | `#0f0f12` | Separadores editoriales, botón secundario |
| `--border-dark` | `#2a2e36` | Bordes sobre `--brand-dark` |

Los tokens están en `:root` de `globals.css`; `.surface-dark` los redefine para
las superficies oscuras. Un bloque `@theme` mínimo expone los colores y fuentes
a las utilidades de Tailwind.

## Tipografía

- **Display:** Cabinet Grotesk (700, 800), tracking negativo (`-0.025em` a
  `-0.045em`).
- **Cuerpo:** Switzer (400, 500, 600).
- **Metadatos:** stack mono del sistema (`ui-monospace`), en mayúsculas con
  tracking `0.06em` a `0.2em`.

Ambas se cargan desde Fontshare en el `<head>` de `src/app/layout.tsx`.

Escala (variables `--h1-size`...): h1 `clamp(2.25rem, 3.6vw, 3.25rem)`, h2
`clamp(1.75rem, 2.6vw, 2.25rem)`, h3 `clamp(1.25rem, 1.8vw, 1.5rem)`, cuerpo 16px.
Los héroes de home, categoría y artículo usan tamaños propios del prototipo.

## Espaciado y layout

- Contenedor de 1280px (`.container`), gutters de 24px en móvil y 48px desde
  768px. Variantes `--narrow` (760px) y `--wide` (1320px).
- Secciones de 64px verticales (`.section`), 40px en `--tight`.
- Nav fijo de 64px; el filtro (`.filterbar`) queda sticky debajo.
- Artículo: `240px / 1fr / 1fr` con la tabla de contenidos a la izquierda y la
  tarjeta de autor a la derecha, desde 980px.

## Componentes

| Componente | Tipo | Notas |
|---|---|---|
| `Nav` | Client | Marca, categorías, búsqueda ⌘K, sesión (Iniciar sesión / Crear cuenta o Escribir, campana y menú de cuenta), menú móvil |
| `Footer` | Server | Categorías, autores (los que tienen posts publicados), Lúmina W, contacto |
| `PostCard`, `PostRow` | Client | Tarjeta del feed (la primera abarca 2 columnas) y fila del archivo |
| `CoverArt` | Server | 12 artes SVG geométricos, o imagen real si el post tiene portada. El arte `grid` limita a 0 los `<rect>` de tamaño negativo del prototipo (mismo dibujo, sin errores de consola) |
| `Byline`, `Avatar` | Client / Server | Iniciales sobre círculo, o foto |
| `MarkdownBody` | Server | Cuerpo del post en Markdown, sanitizado; `.prose` le da estilo |
| `Toc`, `ReadingProgress` | Client | Tabla de contenidos con scrollspy y barra de progreso |
| `ArticleActions`, `ShareCard` | Client | Like, guardar, compartir (WhatsApp, Facebook, X, LinkedIn, Instagram vía menú nativo, copiar) |
| `Comments` | Client | Hilos anidados hasta 4 niveles, Markdown ligero; inicia sesión para escribir. Un comentario retenido por la moderación lleva la etiqueta `.status--pending` "En revisión" y solo lo ven su autora y la admin |
| `Newsletter` | Client | Banda oscura al pie de home, artículo, categoría y perfil |
| `NavSearch`, `SearchBar` | Client | Búsqueda ⌘K en overlay con resultados en vivo (`NavSearch`) y barra de `/search` (`SearchBar`) |
| `PostEditor` | Client | Editor en Markdown con vista previa; sube la portada y las imágenes del cuerpo con `ImageUpload` |
| `ImageUpload` | Client | Botón que sube una imagen a `/api/upload` (`.btn-secondary.btn-sm`, o `.chip` en la barra del editor) |
| `Pagination` | Server | Anterior / Siguiente con links reales y "Página X de Y" (`.pagination`, `.btn-secondary.btn-sm`). No estaba en el diseño: usa las primitivas existentes |
| `LegalPage` | Server | Encabezado `.section-hero` + `.prose.prose--legal` (columna de 760px, sin la letra capital del artículo) |
| `ConfirmDialog` | Client | Modal de confirmación (en lugar de `confirm()`), con foco atrapado y cierre con Esc. No estaba en el diseño: usa las primitivas existentes |
| `Select` | Client | Desplegable propio (`.select__menu`) que reemplaza al `<select>` nativo; su valor viaja en un input oculto si lleva `name` |
| `LanguageSwitch` | Client | Cambia entre español e inglés (nav y menú móvil). Es un enlace normal que guarda el idioma en la cookie `lang` |
| `CookieConsent`, `CookiePreferences` | Client | Aviso de cookies de GA4 y enlace "Cookies" del footer para reabrirlo. Solo existen si hay `NEXT_PUBLIC_GA_MEASUREMENT_ID` |
| `NavigationTransitions` | Client | Barra de carga entre rutas (`.is-navigating`), con retardo para no parpadear |
| `useMenu` | Hook | Teclado de los menús desplegables (flechas, Inicio, Fin, Esc, Tab y clic fuera) |
| `Toast` (`useToast`) | Client | Aviso breve del artículo, con región `aria-live` |
| `FollowButton`, `DeletePostButton`, `TrackedLink` | Client | Seguir, borrar un post con confirmación y enlace externo que manda un evento a GA4 |
| `HomeFeed`, `CategoryFeed` | Client | Feed del home y de las categorías con el filtro y el orden en la URL |
| `AccountForms`, `AdminForms`, `components/auth/*` | Client | Formularios de cuenta, panel de la admin y acceso, sobre `useFormAction` |
| `JsonLd` | Server | Datos estructurados (ver [`docs/SEO.md`](docs/SEO.md)) |
| Enlace "Saltar al contenido" (`.skip-link`) | Server | Primer elemento del `<body>`; solo se ve al recibir foco. Lleva a `#main-content` |

El filtro por categoría del home (`.filterbar .chip`) y el orden de las
categorías son links (`<a class="chip">`), no botones: el estado vive en la URL
(`?category=`, `?sort=`) para poder paginar en el server. Se ven igual; el chip
activo lleva `aria-current`.

Las pantallas que el prototipo no cubre (inicio de sesión, registro, verificar,
restablecer, editor, cuenta, notificaciones, panel admin y de usuarios, páginas
legales) reutilizan las primitivas del design system: `.btn-primary`, `.btn-secondary`, `.input`,
`.chip`, `.tag`, `.notice`, `.panel`, `.item`, `.status`. Van al final de
`globals.css`, bajo "Añadidos a la implementación".

## Covers

Un post sin portada recibe un cover determinístico (`coverFor` en
`src/lib/cover.ts`): el destacado usa `geometric-w` oscuro; el resto elige tipo
según la categoría (seguridad: candado, llave o escudo; desarrollo: esquema,
ramas o grid...) y paleta (`dark`, `blue`, `paper`) a partir del slug. Si el post
tiene portada (campo "Portada" del editor, o `cover` en un post por archivo), se
muestra esa imagen. Los tres posts migrados ya la tienen.

## Valores por defecto del panel "Tweaks"

El prototipo traía un panel de ajustes; la implementación fija sus valores por
defecto: densidad `editorial` (feed en filas), acento `standard`, covers
`image` (geométricos), barra de progreso y tabla de contenidos sticky activas.
El `<body>` lleva `density-editorial accent-standard cover-image`.

## Accesibilidad de diseño

- Objetivo: WCAG 2.1 AA.
- Foco visible: `outline: 2px solid var(--accent-link)` con offset de 3px.
- Contraste: pasan `--text-primary` (18,3), `--text-muted` (6,15) y el texto
  atenuado sobre oscuro (`--text-on-dark-muted`, 6,68). No pasan 4,5 en texto
  normal `--text-faint`, `--accent-link`, `--brand-blue` ni el texto blanco
  sobre `--brand-blue`. Cambiarlos altera el diseño y lo decide la dueña: pares
  medidos y pendientes en [`docs/ACCESSIBILITY.md`](docs/ACCESSIBILITY.md).
- El resto (teclado, lectores de pantalla, `lang`, movimiento) está en
  [`docs/ACCESSIBILITY.md`](docs/ACCESSIBILITY.md).

## Voz

Español neutro y inglés, los dos con tuteo, directos y sin hype: "Sin filtro
corporativo" / "No corporate filter". Frase, no título ("Crear cuenta", no
"Crear Cuenta"; "Create account", no "Create Account"). Todo texto nuevo va en
los dos diccionarios ([`docs/I18N.md`](docs/I18N.md)).
