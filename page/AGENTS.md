# AGENTS.md: luminaw-page

Instructions for any AI coding agent (Claude Code, Codex, Cursor, Copilot, Gemini and others) working on **luminaw.co**. This is the canonical contract of the repo; `CLAUDE.md` imports it and adds only the critical items. What goes in each section is in the Documentation Standard of `lumina-w/engineering-standards` (`docs/engineering-standard/documentation-standard.md`, "AGENTS.md").

If something is not described here but matters, ask before changing it.

## Contents

<!-- toc -->

- [Mandatory standard](#mandatory-standard)
- [Project](#project)
- [Commands](#commands)
- [Architecture map](#architecture-map)
  - [Page composition and navbar](#page-composition-and-navbar)
  - [Design system](#design-system)
  - [Browser scripts](#browser-scripts)
  - [Legal pages](#legal-pages)
  - [SEO and production surface](#seo-and-production-surface)
- [Conventions](#conventions)
  - [Keep docs in sync](#keep-docs-in-sync)
  - [Bilingual: every UI change in es and en](#bilingual-every-ui-change-in-es-and-en)
  - [UI changes: SEO, performance and a11y](#ui-changes-seo-performance-and-a11y)
  - [Design rules that cut across files](#design-rules-that-cut-across-files)
  - [Brand voice and identity](#brand-voice-and-identity)
- [Testing](#testing)
- [Constraints](#constraints)
  - [What you can do without asking](#what-you-can-do-without-asking)
  - [What you must confirm first](#what-you-must-confirm-first)
  - [What you must never do](#what-you-must-never-do)
- [Deployment and CI](#deployment-and-ci)
- [Related repositories](#related-repositories)

<!-- tocstop -->

## Mandatory standard

Before any change, read [`.agents/agent-standard.md`](/.agents/agent-standard.md) and follow it. It is the Lúmina W agent standard, a byte-for-byte copy of `docs/agent-standard.md` in `lumina-w/engineering-standards` (`v1.11.1`): branches, commits, verification, collision checks, pull requests, merging limits and documentation. Never edit the copy here; change the canonical file and recopy it. This file adds only what is specific to this repository and wins over the standard where they overlap.

The git flow of this repo (`dev -> stg -> main`) is in [`.claude/shared-git-flow.md`](/.claude/shared-git-flow.md), also a verbatim copy that is never edited here.

## Project

Marketing site for **Lúmina W S.A.S** (`https://luminaw.co`), a software agency in Medellín, Colombia. Kind: **Landing**. Static Astro 7 build (no server runtime) with Tailwind v4 and TypeScript, hosted on Vercel. React is installed as a dependency but not registered or used. **Bilingual**: Spanish (`es-CO`) is the default at `/`; English (`en`) is served under `/en/*`. The contact form posts leads to Lúmina W OS; this repo has no backend and no database.

## Commands

No devcontainer exists yet in this repo (see [Constraints](#constraints)); the commands run with Node `>= 22.12.0` (enforced by `package.json` `engines`, which Vercel reads; `.nvmrc` pins it for CI). This table is the only place they are written; the README links here.

| Task               | Command                                                                                    |
| ------------------ | ------------------------------------------------------------------------------------------ |
| Install            | `npm ci`                                                                                   |
| Test (full suite)  | None: no test runner is configured. Adding one is an explicit decision, not a side effect. |
| Typecheck          | None wired to a script (no `astro check`)                                                  |
| Lint               | None wired to a script (`.eslintrc.mjs` exists, no `lint` script)                          |
| Format             | `npm run format` (`prettier --write .`); `npm run format:check` is the CI gate             |
| Build              | `npm run build` (static build to `dist/`, also generates `sitemap-index.xml`)              |
| Run locally        | `npm run dev` (`http://localhost:4321`); `npm run preview` serves the built `dist/`        |
| Astro CLI          | `npm run astro -- <args>` (for example `npm run astro -- add <integration>`)               |
| Tables of contents | `python3 <engineering-standards>/scripts/docs_toc.py --fix`                                |
| Docs check         | `python3 <engineering-standards>/scripts/docs_check.py --enforce`                          |

## Architecture map

| Folder                                                       | What lives there                                                                                                               |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------ |
| `src/pages/index.astro`                                      | es landing, sections in nav-anchored order                                                                                     |
| `src/pages/{terms,privacy,cookies,productos,contacto}.astro` | es standalone pages                                                                                                            |
| `src/pages/en/`                                              | en twins (index, terms, privacy, cookies, products, contact)                                                                   |
| `src/layouts/Layout.astro`                                   | `<head>` SEO, JSON-LD, hreflang, global shell, global script imports                                                           |
| `src/i18n/`                                                  | `es.ts` + `en.ts` copy dictionaries (`en` typed `: Dictionary`); `utils.ts` locale, anchor and path helpers (`localizedPages`) |
| `src/components/sections/`                                   | Hero, Fork, Problem, Agitation, Marquee, Solution, Process, Manifesto, WhyUs, TerraCore, FAQ, Contact, ProductsPage            |
| `src/components/ui/`                                         | NavBar, Footer, Loader, CookiesBanner, Icon                                                                                    |
| `src/scripts/`                                               | Vanilla TS run in the browser, imported via `<script>`                                                                         |
| `src/lib/contact.ts`                                         | Contact form codes (`NEED_VALUES`, `STAGE_VALUES`)                                                                             |
| `src/styles/global.css`                                      | The whole design system: tokens, `@theme`, every BEM component (single file)                                                   |
| `supabase/leads.sql`                                         | Former shared `public.leads` DDL; unused here                                                                                  |
| `public/`                                                    | Brand assets, icons, images, videos, `robots.txt`, `llms.txt`                                                                  |
| `vercel.json`                                                | Security headers, cache rules, redirects                                                                                       |

`@/` resolves to `/src` (in both `tsconfig.json` paths and the Vite resolver in `astro.config.mjs`). Always import via `@/components/...`, `@/scripts/...`, `@/layouts/...`, `@/styles/...`, never relative paths.

### Page composition and navbar

`src/pages/index.astro` mounts sections in a fixed order. Each section's `id` must match an anchor in `src/components/ui/NavBar.astro` and `Footer.astro`.

The ghost ornament (`.ghost-num`, top-right of every section's `s-head`) is a **faded context word** mirroring the navbar label, not a numeral: it tells the user where they are. When you add, remove, or reorder a section, set its `.ghost-num` text to the section's navbar label. The class name is kept for CSS continuity.

Current order: `Hero (no ghost word) · Fork=Empieza · Problem=Problema · Solution=Servicios · Process=Proceso · WhyUs=Nosotros · TerraCore=Producto · FAQ · Contact=Contacto`. Marquee, Manifesto, and Agitation/Stakes sit between sections without anchors or ghost words (decorative interleave).

The navbar has four top-level items, `Servicios · Proceso · Producto▾ · Nosotros`, plus the `Agenda llamada` CTA. Only `Producto▾` is a dropdown: it hover-opens on `(hover: hover) and (pointer: fine)` plus click-toggle for keyboard and touch. Its contents come from `nav.productMenu` in `es.ts`/`en.ts` (the single source, never hardcoded in markup): a bold `Ver todos los productos` header (`.nav__dropdown-link--all`) linking to `/productos`, then one entry per product. Each product carries a `status` (`live`/`soon`) that drives a status dot (`.nav__dot--live/--soon`) and a badge (`.nav__badge--live/--soon`), and links to its own landing in a new tab (TerraCore to `terracoreapp.co`, OKroot to `okroot.co`).

Demoted sections (Inicio, Empieza, Problema, FAQ, Blog) stay reachable via scroll and the Footer, which lists every section. Desktop (`.nav__links`) and mobile (`.nav__mobile`) markup is duplicated, not shared: update both.

### Design system

`src/styles/global.css` holds the entire design system: Fontshare import, `@theme` tokens (Tailwind v4 inline theme), `:root` tokens, base typography, `.btn-*` primitives, every section's layout, nav, loader, cursor glow and scroll animations. Components use semantic BEM classes from this file; `tailwind.config.mjs` exists mainly so Tailwind can tree-shake the few utilities used in inline-styled spots and legal pages. Full token and component reference: [`DESIGN.md`](/DESIGN.md).

- **Type**: `var(--font-display)` (Cabinet Grotesk 700/800) for headings, `var(--font-body)` (Switzer 400/500/600) for prose, loaded from Fontshare with `font-display: swap`.
- **Palette**: blue is principal (`--brand-blue #407bff`: links, tags, TerraCore, focus); amber is the strategic accent (`--brand-accent #f5a623`: primary-button bg, eyebrow dash, highlighted borders, marquee and hero shapes); plus `--brand-dark #1b1f28`, `--brand-light #dee9ff`, `--bg-page #fafafa`.
- **Amber is fill-only**: as text or a small icon on light surfaces use `--brand-accent-ink #8a5a06`; primary-button text is dark (`--brand-dark`), never white.
- **Green has one purpose**: the live product status on dark surfaces (`#22c55e` dot, `#6ee7a0` text), shared by `.nav__dot--live`, `.nav__badge--live` and `.prod-card__status--live`. The `soon` status uses amber (`var(--brand-accent)` dot, `#f5c97a` text). Never use green for accents, links or buttons.
- **Square and flat**: radii `0/2/4px`, no `box-shadow`; elevation is a 1px border.
- **Dark surfaces**: sections like Contact and the Footer use `class="surface-dark"`, which flips `--bg-card`, `--text-primary`, `--text-muted` and `--border-base`. Attach it to a new dark section instead of overriding colors per element. `--border-strong` is **not** flipped (stays `#0f0f12`, invisible on dark), so on dark use `rgba(255,255,255,0.14)` explicitly (see `.contact__form`).

### Browser scripts

`src/scripts/*.ts` run in the browser, imported via `<script>import '@/scripts/foo.ts';</script>` in `Layout.astro` (global) or the relevant component. They query the DOM by ID/class and bind listeners; nothing is reactive or framework-bound.

- **`nav.ts`**: scroll listener (nav bg is always dark, no `.scrolled` state), mobile burger, dropdown groups (`[data-nav-group]`).
- **`cookies.ts`**: gates Google Analytics 4 (`G-RBNC0VP6D3`, hardcoded). GA loads only after Accept on the banner; `localStorage` key `lw_cookies` = `accepted` / `rejected`. The Cookies policy documents this flow: update both together. If the ID moves to env (`PUBLIC_GA_ID`), update the script and the `<link rel="dns-prefetch">` together.
- **`cursor.ts`**: `#cursor-glow` lerps toward the pointer at 0.18; hidden on `(pointer: coarse)` or `prefers-reduced-motion`.
- **`scrollAnimations.ts`**: one IntersectionObserver, threshold 0.12, **unobserves after first hit**. A `<noscript>` fallback in `Layout.astro` forces `.animate-on-scroll` visible.
- **`contact.ts`**: POSTs JSON from the browser to the Lúmina W OS public lead API (`/api/public/v1/leads/`). Field `name` attrs are `name/company/email/phone/need/stage/message` plus the required `consent` checkbox (links to the localized Privacy page), IDs prefixed `c-…`. `need`/`stage` values are stable English codes (`NEED_VALUES`/`STAGE_VALUES` in `src/lib/contact.ts`), labels in `contact.needOptions`/`contact.stageOptions` keyed by code, sent as `interest`/`declared_stage`. A hidden `website` honeypot traps bots and a Cloudflare Turnstile token goes as `bot_token`. It also sends `locale` (`html[lang]`), `source` (page path) and a `submission_id` (UUID reused while the payload is unchanged, so a retry is not a new lead). `Contact.astro` passes the endpoint, site origin and Turnstile key and script only when `VERCEL_ENV` is `production` (`PUBLIC_LEAD_API_URL`, `PUBLIC_LEAD_SITE_ORIGIN`, `PUBLIC_TURNSTILE_SITE_KEY`, `PUBLIC_TURNSTILE_SCRIPT_URL`, see `.env.example`; HTTPS only). Anywhere else (stg Preview, local) the form cannot send and shows its error. Lúmina W OS stores and notifies the lead.
- **`loader.ts`**: fills the `#loader` progress bar on `window.load`, fades it out and removes it from the DOM. Honors `prefers-reduced-motion`. Imported by `Loader.astro`.
- **`faq.ts`**: single-open accordion. Imported by `FAQ.astro`.

### Legal pages

`/terms`, `/privacy`, `/cookies` (and their en twins) share one shape:

```html
<article class="legal">
  <header class="legal__head">…</header>
  <p class="legal__intro">…</p>
  <div class="legal__body">
    <nav class="legal__toc">…</nav>
    <div class="legal__content">
      <section id="sec-01" class="legal__section">…</section>
      …
    </div>
  </div>
</article>
```

The TOC is sticky on the left at ≥1024px (`position: sticky; top: 88px`) and inline above the content on mobile. Anchors are zero-padded (`#sec-01` to `#sec-10`). The TOC is generated from the `sections` array in each page's frontmatter: keep it in sync with the actual `<section>` order.

### SEO and production surface

- **`Layout.astro`** owns canonical, OG, Twitter, `hreflang` and the JSON-LD `@graph` (`ProfessionalService` + `WebSite` + `WebPage`). Verification meta tags for Google, Bing, Yandex and Facebook are placeholder comments: replace them, don't duplicate them.
- **`public/robots.txt`** explicitly allows about 20 named AI crawlers (GPTBot, ClaudeBot, anthropic-ai, PerplexityBot, etc.). Intentional: the site is commercial and meant to be cited by LLMs.
- **`public/llms.txt`** follows `llmstxt.org`; keep it updated when product pricing, retainer terms or services change. It mirrors the landing copy and the Terms page.
- **`vercel.json`** carries security headers (HSTS preload, X-Frame-Options, X-Content-Type-Options, Referrer-Policy, Permissions-Policy), immutable cache for `/brand`, `/icons`, `/images`, `/_astro` and image extensions, and 301 redirects from old `/legal/*` paths to `/terms`, `/privacy`, `/cookies`, and from `/sitemap.xml` to `/sitemap-index.xml`.
- **`astro.config.mjs`** configures `@astrojs/sitemap`: filters out `/404`, `changefreq=monthly`, `priority=0.7`, fresh `lastmod` per build. Output `dist/sitemap-index.xml` to `dist/sitemap-0.xml`.

## Conventions

### Keep docs in sync

After **any** change, before finishing, check whether it changed anything the docs describe: dependencies, folder structure, architecture, scripts, env vars, endpoints, services, conventions, routes, brand or legal data. If it did, update **every** affected Markdown file in the same change (`AGENTS.md`, `CLAUDE.md`, `DESIGN.md`, `README.md`, any other `.md`). When unsure, document it. The invariant: the docs always describe the repo exactly as it is now; a change is not done until its docs match.

### Bilingual: every UI change in es and en

Whenever you create, edit, or delete a UI section, component, or page, make the same change for English in the same commit. Copy lives in `src/i18n/es.ts` + `src/i18n/en.ts`; every key must exist in both (`en.ts` is typed `: Dictionary` and breaks the build if a key is missing). A standalone page under `src/pages/` needs its twin under `src/pages/en/`, with locale-specific slugs registered in `localizedPages` in `src/i18n/utils.ts`. Shared `.astro` markup and `global.css` serve both locales, so structure-only or style-only changes need no copy mirroring; any new or changed string, label, alt text or route must land in both dictionaries.

### UI changes: SEO, performance and a11y

Whenever you **create, edit, or delete** a section, page, or UI component, every checklist below must pass before the change is done. Target: Lighthouse **≥ 95** in SEO, Performance and Accessibility on the changed page.

**SEO (every page/section):**

- Exactly one `<h1>` per page; headings nest in order (`h1 → h2 → h3`, never skip a level).
- Unique, descriptive `<title>` (≤ 60 chars) and meta `description` (≤ 160 chars) per page, set via `Layout.astro` props, never duplicated across pages.
- Canonical URL present and correct (`trailingSlash: 'never'`); no accidental duplicate-content URLs.
- Semantic landmarks: `<header> <nav> <main> <section> <footer>`. Each `<section>` keeps its anchor `id` and a label (heading or `aria-label`).
- JSON-LD `@graph` in `Layout.astro` stays valid; update the relevant node (`WebPage`, `FAQPage`, `ProfessionalService`, `BreadcrumbList`) when the matching content changes. Validate against schema.org.
- OG + Twitter tags resolve (title, description, image, `og:image:alt`).
- Every `<img>` has descriptive `alt` (empty `alt=""` only for purely decorative); real `<a href>` for internal links (no JS-only navigation).
- `hreflang` alternates for `es` ⇄ `en` stay in sync when a route is added or removed.
- **On any content, route or product change, update the discovery and machine files in the same commit:** `public/llms.txt`, `public/robots.txt`, the sitemap filter in `astro.config.mjs` (output is regenerated on build), and the JSON-LD and meta above. Keep brand and legal data (`contact@luminaw.co`, WhatsApp, `Lúmina W S.A.S`) consistent across all of them.

**Performance (every page/section):**

- Static-first. No client JS unless required; if needed, vanilla TS imported inline (`src/scripts/*.ts`), kept minimal. No new framework runtime without confirmation.
- Images: modern format (`.webp`), explicit `width`/`height` (zero CLS), `loading="lazy"` + `decoding="async"` below the fold; the LCP image (hero) loads eager or preloaded, never lazy. Use `srcset`/`sizes` for responsive art.
- No layout shift: reserve space for any async or animated element. CLS target ≈ 0.
- Fonts via Fontshare with `preconnect`/`dns-prefetch` in `Layout.astro` and `font-display: swap`. No new font without confirmation.
- CSS stays in the single `global.css`; reuse tokens and BEM, no unused bloat, no `box-shadow`.
- Third-party scripts `async`/`defer` and consent-gated where applicable (GA loads only after Accept).
- Honor `prefers-reduced-motion` for any new motion (mirror the existing cursor, scroll and loader gates).
- Keep the immutable cache headers in `vercel.json` covering any new asset type.

**Accessibility (WCAG 2.2 AA, every page/section):**

- Semantic HTML first; ARIA only to fill gaps, never to replace native elements.
- Fully keyboard operable; visible focus on every interactive element (`:focus-visible`); logical tab and DOM order; no keyboard traps.
- Every form control has an associated `<label>`; required fields marked (visually + `required`); errors and status announced via `role="alert"` / `role="status"` / `aria-live`.
- Color contrast ≥ **4.5:1** for text, ≥ **3:1** for large text, icons and UI borders; verify on `.surface-dark` too.
- Images: meaningful `alt`; decorative content `alt=""` or `aria-hidden="true"`.
- One set of landmarks per page; correct heading outline (shared with SEO above).
- `lang` attribute matches the locale (`es` / `en`); `hreflang` alternates correct.
- Touch and click targets ≥ 24×24 px (WCAG 2.2 `2.5.8`); aim for 44×44.
- Any element with `.animate-on-scroll` starts at `opacity: 0` and MUST be reached by the IntersectionObserver, or it stays invisible: verify it animates in, or do not add the class.

### Design rules that cut across files

1. **CTAs are text-only, buttons and links alike.** Every `<button>`/`.btn-*` and every CTA-style anchor (`.service__cta`, `.fork__cta`, `.prod-card__cta`, `.nav__cta`, and any new "Saber más / Solicitar / Conocer …" link) carries label text only: no arrow glyphs (`→ › » ↗ ⟶`), no `Icon`/SVG children, no chevron pseudo-elements. `.service__cta::after` is the animated underline (`content: ''`) and is allowed. Icons stay fine outside CTAs: nav burger and chevrons, Footer social links, WhatsApp FAB, decorative card and feature badges, FAQ accordion `+`.
2. **Animated underline** on `.nav__link`, `.footer__col a`, `.service__cta` and in-body legal anchors: `scaleX` with a `transform-origin` shift (`right` to `left` on hover, back to `right` on hover-out), so the line enters left to right and exits right to left. `.btn-primary` / `.btn-secondary` / `.btn-ghost` are filled CTAs and do **not** get it. The default `a:hover` underlines globally, so a new button-like anchor class goes into the `a.btn-…, a.<class>` reset block in `global.css` (around lines 130 to 161) to prevent a double underline.
3. **`translateX` is reserved for `@keyframes marquee`.** Other interactions use `translateY` (button active, form field entrance, scroll fade-up) or opacity and `scaleX` (underlines, dropdowns). Hover `translateX` indents were removed on purpose: don't bring them back.
4. **Hard-coded colors** stay out: use tokens (`var(--brand-blue)`, `var(--text-primary)`, etc.).

### Brand voice and identity

- **Legal name**: Lúmina W S.A.S, domiciled in Medellín, Antioquia, Colombia.
- **Email**: `contact@luminaw.co`. **WhatsApp**: `+57 310 828 3088`. They appear in the Footer brand block, Schema.org `ProfessionalService`, `llms.txt` and the three legal pages: keep them in sync when one changes.
- **Tagline**: _"Creamos software. Los negocios lo rentan."_
- **Thesis line** (Manifesto + `llms.txt`): _"No vendemos tecnología. Vendemos operaciones que funcionan sin que tengas que pensar en ellas."_
- **Tone**: directo, breve, español colombiano. No English jargon in public copy ("leads", "stakeholders"). Editorial, not marketing fluff.

## Testing

No test runner is configured. Done means `npm run build` and `npm run format:check` both pass (the same pair CI runs); for any UI change, the [SEO, performance and a11y checklists](#ui-changes-seo-performance-and-a11y) are the real bar. Manual smoke for UI work: nav anchors land on the right section, the `Producto▾` dropdown works on hover and click, the mobile burger opens, the accordion expands, the language switcher swaps es ⇄ en, and the contact form validates its fields (it only sends in production).

## Constraints

- Language of end-user-facing text: Spanish (Colombia) by default, with an English mirror under `/en`.
- **No dash in user-facing UI copy**: no hyphen-as-connector, en dash or em dash in rendered text (headings, leads, button labels, card copy, eyebrows, legal prose). Rewrite with a period, comma, colon or split sentence. Exceptions: real compound words (`e-commerce`, `full-stack`), code, URLs and emails, non-prose attributes.
- **Existing copy strings are preserved** unless the task explicitly says to change them. Replace markup and structure freely, but keep `<h1>/<h2>/<p>` text verbatim. The brand has corrected agents on this repeatedly.
- **No Docker environment yet.** The agent standard's "Develop inside the container" has no Compose project to run in this repo; adding one is its own task and PR.
- **No `@lumina-w/w-ui`.** The site's design system lives in `global.css` with local Astro components, against the agent standard's "User interface" section. Migrating onto the library is an owner decision and a separate task.
- **React is a dependency but not wired.** `@astrojs/react`, `react` and `react-dom` are in `package.json`, but `react()` is not registered in `astro.config.mjs` and no `.tsx` exists. Register the integration before the first island, or drop the packages.

### What you can do without asking

- `npm run dev`, `npm run build`, `npm run preview`, `npm run format` / `format:check`, and read-only git (`status`, `log`, `diff`, `branch -a`).
- Refactor markup or class names within a section, as long as anchors (`id`), navbar order and copy strings stay intact.
- Add new design tokens or BEM blocks to `src/styles/global.css`.
- Add new icons to `src/components/ui/Icon.astro` (single switch component, no new files).
- Update SEO meta, JSON-LD, `llms.txt` and `robots.txt` when product info changes.
- Tighten accessibility (ARIA, focus order, reduced-motion gates).

### What you must confirm first

- Changing existing copy strings in `Hero`, `Problem`, `Solution`, `TerraCore`, `WhyUs`, `FAQ`, `Contact`, `Footer`.
- Renaming routes (`/terms`, `/privacy`, `/cookies`, anchor `id`s).
- Adding third-party scripts, fonts, or external dependencies.
- Removing Marquee, Manifesto, or Stakes: decorative but intentional.
- Replacing the hero SVG, the TerraCore dashboard mock, or the TerraCore video.

### What you must never do

- Commit `.env`, secrets, GA debug payloads, or the local `dist/` build.
- Break any [design rule](#design-rules-that-cut-across-files) above (icons or arrows on CTAs, `translateX` hovers, underlines on button-like anchors, green accents).
- Leave documentation out of sync with the repo after a change.

## Deployment and CI

- **`main` is production.** Vercel deploys every push to `main`, so the `stg -> main` PR is the last gate and only the owner merges it. Every PR also gets a Vercel preview.
- **Vercel config lives in `vercel.json`.** Static build with no Functions. The contact form's `PUBLIC_*` env vars are set in Vercel (Project, Settings, Environment Variables) for Production only. They end up in the built HTML by design: no secrets live in this repo.
- **CI on every PR** (`.github/workflows/ci.yml`): job `Format & build` (`npm ci`, `npm run format:check`, `npm run build`), a gitleaks scan, and the `gate` job of `product-ci.yml`. Every workflow, including the shared callers pinned to an `engineering-standards` release tag, runs on `ubuntu-latest` (through the `runner-label` input for the shared ones).
- Any new third-party origin needs a matching `<link rel="preconnect">` / `dns-prefetch` in `Layout.astro`, and an entry in a future Content-Security-Policy if one lands in `vercel.json`.
- History: `feat/i18n-en` (PR #1) predates the branch rule, use `feature/`. The old bare `seo:` and `a11y:` prefixes are now scopes, e.g. `fix(seo): ...`. Older `[ADDING]`/`[UPDATING] --slug` commits come from a prior CMS-style content workflow; not a pattern to imitate.

## Related repositories

| Repository                       | What crosses between them                                                                                                                           |
| -------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `luminaw-os`                     | The contact form posts leads to its public lead API (`/api/public/v1/leads/`); it stores and notifies them.                                         |
| `terracore-page`, `okroot-page`  | Product landings linked from the `Producto▾` menu and `/productos`. `supabase/leads.sql` stays byte-identical in the three repos (change together). |
| `blog-w`                         | The blog at `blog.luminaw.co`, linked from the site copy and JSON-LD `sameAs`.                                                                      |
| `lumina-w/engineering-standards` | Source of `.agents/agent-standard.md`, `.claude/shared-git-flow.md`, `CONTRIBUTING.md`'s "Branches and commits" and the shared workflows.           |
