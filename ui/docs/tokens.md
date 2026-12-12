# w-ui tokens v0.1

Status: first proposal, pending owner approval. Source of truth: `src/tokens/tokens.json`.
`pnpm run tokens:build` regenerates `src/styles/tokens.css`; never edit the generated file.

## Contents

<!-- toc -->

- [Sources and decisions](#sources-and-decisions)
- [Naming](#naming)
- [Color roles](#color-roles)
- [Typography](#typography)
- [Space, layout and sizes](#space-layout-and-sizes)
- [Shape, depth, motion](#shape-depth-motion)
- [Assets](#assets)
- [Migration notes per product](#migration-notes-per-product)

<!-- tocstop -->

## Sources and decisions

| Topic          | wavival.dev      | Lúmina W page   | Blog W          | Lúmina W OS     | w-ui v0.1                                                                         |
| -------------- | ---------------- | --------------- | --------------- | --------------- | --------------------------------------------------------------------------------- |
| Display font   | Raleway          | Cabinet Grotesk | Cabinet Grotesk | Inter           | **Raleway** (600 to 800)                                                          |
| Body font      | Poppins          | Switzer         | Switzer         | Inter           | **Poppins** (400, 500, 600)                                                       |
| Primary action | `#1565c0` blue   | `#f5a623` amber | `#407bff`       | `#f5a623` amber | Blue `#1565c0` for every product (Lúmina W amber retired)                         |
| Signal blue    | `#407bff`        | `#407bff`       | `#407bff`       | `#407bff`       | `--w-color-accent` (fills, bars, large text only)                                 |
| Radii          | 0 / 2px          | 0 / 2 / 4px     | 0 / 2 / 4px     | 6 / 10 / 14px   | **0 surfaces, 2px controls**, 4px and full available                              |
| Shadows        | none             | none            | none            | restrained      | None, plus `overlay` for dialogs and menus                                        |
| Dark mode      | `.dark`, default | `.dark`         | `.dark`         | `class`         | `.dark` or `data-theme="dark"`; `data-theme="system"` opts into the OS preference |
| Spacing        | Tailwind 4px     | 96px sections   | 96px sections   | Tailwind 4px    | 4px scale plus fluid layout tokens from wavival.dev                               |

wavival.dev is the reference because it is the newest system (Design System v4) with documented
WCAG ratios. Values from the other three products only enter where wavival.dev has no answer
(`caption` 14px, `heading-sm`/`heading-xs`, `mono`, `overlay` shadow).

## Naming

Every token is a CSS custom property with the `--w-` prefix:
`--w-<category>-<role>[-<variant>]`. Categories: `palette`, `color`, `font`, `font-family`,
`font-weight`, `space`, `layout`, `size`, `radius`, `border`, `shadow`, `blur`, `opacity`,
`focus`, `duration`, `easing`, `breakpoint`, `z-index`.

- `palette` holds raw primitives (`--w-palette-blue-700`). Components never read them.
- `color` holds semantic roles, the only colors components use (`--w-color-text-link`).
- Typography is composite: `--w-font-<style>-{family,weight,size,line-height,letter-spacing}`.

## Color roles

What each role is for lives in `src/tokens/usage.ts` (`colorUsage`, `paletteUsage`,
`fontUsage`, `brandFileUsage`); Storybook prints it next to every swatch, specimen and file,
and a test fails when a token has no description.

Added for destructive actions: `action-danger` and `action-danger-hover` (palette `red-700` and
the new `red-800`), the fill of a primary button with `tone="danger"`. They stay the same red in
both themes, like `action-primary`, so white text keeps 4.5:1; secondary and ghost danger buttons
use the theme-aware `status-danger` for text and border instead, because a dark red fails on dark
surfaces.

Added for code blocks: `bg-code` (light `#1b1f28`, dark `#1a1a2e`) and `text-code` (`#e8eaf6`).

| Token                                | Light                                   | Dark                                    | Replaces (wavival.dev / Lúmina W)          |
| ------------------------------------ | --------------------------------------- | --------------------------------------- | ------------------------------------------ |
| `bg-canvas`                          | `#f0f4ff`                               | `#0f1117`                               | `--bg` / `--bg-page`                       |
| `bg-surface`                         | `#ffffff`                               | `#1a1f2e`                               | `--surface` / `--bg-card`                  |
| `bg-subtle`                          | blue 6%                                 | blue 8%                                 | `--tint` / `--bg-soft`                     |
| `bg-header`                          | canvas 85%                              | canvas 85%                              | `--nav` / `--nav-blur`                     |
| `bg-inverse`                         | `#1b1f28`                               | `#e8eaf6`                               | `--brand-dark`                             |
| `border-default`                     | `#e2e8f0`                               | `#2d3748`                               | `--line` / `--border-base`                 |
| `border-strong`                      | `#cbd5e1`                               | `#4a5568`                               | `--line-2`                                 |
| `border-emphasis`                    | `#1a1a2e`                               | `#e8eaf6`                               | `--text` rules / `--border-strong`         |
| `text-primary`                       | `#1a1a2e`                               | `#e8eaf6`                               | `--text` / `--text-primary`                |
| `text-secondary`                     | `#4b5563`                               | `#9ca3af`                               | `--muted` / `--text-muted`, `--text-faint` |
| `text-inverse`                       | `#e8eaf6`                               | `#1a1a2e`                               | `--text-on-dark`                           |
| `text-link`, `text-link-hover`       | `#1565c0`, `#0f4c91`                    | `#5b8cff`, `#82a8ff`                    | `--link`, `--link-h` / `--accent-link`     |
| `text-accent`                        | `#1565c0`                               | `#5b8cff`                               | `--blue-text`                              |
| `accent`, `accent-subtle`            | `#407bff`, `#dee9ff`                    | `#407bff`, blue 16%                     | `--blue` / `--brand-blue`, `--brand-light` |
| `action-primary`, `-hover`           | `#1565c0`, `#0f4c91`                    | same                                    | `--btn`, `--btn-h`                         |
| `action-danger`, `-hover`            | `#b91c1c`, `#991b1b`                    | same                                    | new: destructive primary button fill       |
| `text-on-action`                     | `#ffffff`                               | `#ffffff`                               | `--on-btn`                                 |
| `focus-ring`                         | `#1565c0`                               | `#5b8cff`                               | `--link` outline                           |
| `status-success/warning/danger/info` | `#15803d` `#c2410c` `#b91c1c` `#1565c0` | `#4ade80` `#fb923c` `#fca5a5` `#5b8cff` | `--ok`, `--warn`, `--danger`               |
| `bg-input`                           | `#f0f4ff`                               | `#0f1117`                               | form field background                      |
| `status-*-subtle`                    | green, orange, red, blue 100            | green 900, orange, red, blue 950        | new: status badge backgrounds              |
| `selection`, `scrim`                 | blue 24%, ink 60%                       | blue 32%, black 70%                     | new                                        |

One palette serves every product; there is no per-brand color layer. A block that keeps one
mode inside a page of the other uses `data-surface="dark"` or `data-surface="light"`, which
remaps every color role. Every text pair is checked
at 4.5:1 or more in both themes by
`tests/tokens.test.ts`.

## Typography

Added with the content atoms: `quote-lg`, `quote-md`, `quote-sm` (quotes), `stat-lg`,
`stat-md`, `stat-sm` (figures), `numeral` (decorative numbers), `nav` (header links, 12px
bold, 0.14em, uppercase) and `meta` (mono 12px semibold, 0.06em, uppercase). Sizes
`marker-sm` 5px and `marker-md` 8px back the `Marker` shapes.

| Style                             | Size                      | Line height       | Tracking | Weight | wavival.dev origin             |
| --------------------------------- | ------------------------- | ----------------- | -------- | ------ | ------------------------------ |
| `display-2xl`                     | clamp(56px, 10vw, 160px)  | 0.9               | -0.05em  | 800    | `.display-about`               |
| `display-xl`                      | clamp(52px, 9vw, 148px)   | 0.92              | -0.045em | 800    | `.display-case`                |
| `display-lg`                      | clamp(44px, 7vw, 108px)   | 0.95              | -0.04em  | 800    | `.display-page`                |
| `display-md`                      | clamp(40px, 6.4vw, 100px) | 0.95              | -0.04em  | 800    | `.display-cta`                 |
| `display-sm`                      | clamp(36px, 5.2vw, 80px)  | 0.98              | -0.04em  | 800    | `.display-xl`                  |
| `heading-xl`                      | clamp(36px, 5vw, 72px)    | 1                 | -0.035em | 800    | `.h2-section`                  |
| `heading-lg`                      | clamp(32px, 4vw, 56px)    | 1                 | -0.03em  | 800    | `.h2-sub`                      |
| `heading-md`                      | clamp(28px, 3.4vw, 48px)  | 1.05              | -0.03em  | 800    | `CaseSection` h2               |
| `heading-sm`                      | clamp(20px, 1.8vw, 24px)  | 1.2               | -0.01em  | 700    | Blog W h3                      |
| `heading-xs`                      | 17px                      | 1.3               | 0        | 700    | Blog W h4                      |
| `lead`                            | clamp(22px, 2.2vw, 30px)  | 1.25              | -0.01em  | 700    | `.lead`                        |
| `body-lg` / `body-md` / `body-sm` | 18 / 16 / 15px            | 1.7 / 1.75 / 1.75 | 0        | 400    | `.body-*`                      |
| `caption`                         | 14px                      | 1.5               | 0        | 400    | Blog W small, OS controls      |
| `label-md` / `label-sm`           | 12 / 11px                 | 1                 | 0.16em   | 700    | `.eyebrow`, `.label-sm`        |
| `button`                          | 13px                      | 1                 | 0.1em    | 700    | `.btn`                         |
| `button-sm`                       | 12px                      | 1                 | 0.12em   | 700    | `.btn-compact`, `.action-link` |
| `code`                            | 14px                      | 1.6               | 0        | 400    | new, system mono               |

Each style also carries `text-transform` (uppercase for `label-*` and `button*`). Every style
has a generated class, `w-text--<style>` (`src/styles/typography.css`). New styles: `caption-sm`
13px (hints, errors), `index` 13px/800, `chip` 12px/500, `status` 12px/600.

The wavival.dev page-specific sizes `display-index`, `display-uses` and `display-hero` are not
in the shared scale; they sit within 4px of `display-xl` or `heading-lg` and map to those.

## Space, layout and sizes

- `space`: `0`, `px` 1px, `0-5` 2px, then 4px steps `1` to `6` (4 to 24px) with the
  half steps `1-5` 6px, `2-5` 10px, `3-5` 14px, `4-5` 18px and `5-5` 22px used by controls, `8` 32, `10` 40,
  `12` 48, `16` 64, `20` 80, `24` 96, `32` 128. Same keys as the Tailwind scale.
- `layout`: `container` 1280px, `gutter` clamp(20px, 4vw, 48px), `section`
  clamp(80px, 10vw, 144px), `section-compact` clamp(56px, 7vw, 96px), `header-height` 64px,
  `scroll-padding` 88px, `float-offset` 16px, `float-gap` 12px (floating button stack),
  `panel-narrow` 28rem (single-column panels such as sign-in and verification codes).
- `size`: `touch-target` 44px, `control-sm` 40px (OS density), `control-md` 44px,
  `control-lg` 50px, `icon-sm/md/lg` 16/20/24px, `icon-compact` 18px (compact buttons), `fab` 56px, `status-dot` 7px, `status-dot-lg` 8px, `input` 48px, `input-min-width` 12rem, `form-target` 44px,
  `checkbox` 18px, `avatar-sm/md/lg/xl` 28/40/56/104px, `progress` 2px, `marker-sm/md` 5/8px,
  `switch-width/height/thumb` 40/24/18px, `slider-track` 4px, `slider-thumb` 20px,
  `skeleton-line` 12px.

## Shape, depth, motion

- `radius`: `none` 0, `xs` 2px, `sm` 4px, `full` 9999px; roles `surface` (none), `control` (xs).
- `border`: `width-thin` 1px, `width-thick` 2px (active nav bar, focus), `width-bar` 4px.
- `shadow`: `none`, `featured` (inset 3px accent bar), `floating` (floating button),
  `overlay` (dialogs, menus).
- `blur-header` 14px, `opacity-disabled` 0.45, `focus-ring-width` 2px, `focus-ring-offset` 2px.
- `duration`: `fast` 160ms, `base` 200ms, `moderate` 240ms, `slow` 300ms, `page` 600ms, `spin` 700ms (one spinner turn), `pulse` 1400ms (one breath of the loader mark and skeletons); all
  drop to 0.01ms under `prefers-reduced-motion`.
- `easing`: `standard`, `enter`, `exit`.
- `breakpoint`: `sm` 640, `md` 768, `nav` 900, `lg` 1024, `xl` 1280, `2xl` 1536px.
- `z-index`: `base` 0, `raised` 10, `floating` 40, `header` 50, `overlay` 60, `modal` 70, `toast` 80, `loader` 90.

## Assets

One set per brand with its own mark, published as files:

| Brand      | Logo                                                                    | Used by                            |
| ---------- | ----------------------------------------------------------------------- | ---------------------------------- |
| `wavival`  | circuit W (`brands/wavival/logo.webp`, from wavival.dev)                | wavival.dev                        |
| `lumina-w` | origami W (`brands/lumina-w/logo.webp`, from `branding/logos/logo.png`) | Lúmina W page, Blog W, Lúmina W OS |

Each set has `logo.webp`, `favicon.ico` (16/32/48), `apple-touch-icon.png`, `icon-192.png`,
`icon-512.png` and `icon-maskable-512.png`. The Lúmina W icons were generated from the logo
because the existing `logo.ico` was not square (256x162).

Icons: 61 Phosphor glyphs in `icons/`, covering every icon used by the four products. See
[icons.md](/docs/icons.md) for the catalog and the mapping from each product.

## Migration notes per product

- **wavival.dev**: values are unchanged; rename tokens (`--bg` to `--w-color-bg-canvas`, and so on
  per the table above). Tailwind aliases change (`bg-bg` to `bg-canvas`, `text-ink` to `text-fg`).
- **Lúmina W page and Blog W**: fonts change to Raleway/Poppins, the amber accent `#f5a623` is
  retired in favor of the blue action, `--color-page` `#faf9f6`/`#fafafa`
  becomes `#f0f4ff`, `--accent-link` `#1e90ff` (3.1:1, fails AA) becomes `#1565c0`.
- **Lúmina W OS**: Django + Tailwind, no React. The amber `action` buttons become blue. Uses `tokens.css`, `theme.css`, `fonts.css` and
  the raw icons. Radii shrink from 6/10/14px to 0/2px; Inter becomes Raleway/Poppins.
