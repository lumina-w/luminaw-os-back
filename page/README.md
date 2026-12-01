<h1 align="left">
  <img src="public/brand/logo.webp" width="32px" valign="middle">
  Lúmina W • Landing Page
</h1>

![Banner principal](.github/assets/banner-main.png)

> Marketing site for **Lúmina W S.A.S**, a Colombian software startup that builds custom software (Discovery → Build → Launch) and operates SaaS products like TerraCore. Editorial, sober, square-edged design system on top of Astro 6 + Tailwind v4 + TypeScript. Static build, Vercel-hosted, bilingual (Spanish default + English under `/en`), GA4 with consent gating, a contact form backed by a Vercel Function (Supabase + Brevo), full SEO + `llms.txt` for AI crawlers.

[![Live Site](https://img.shields.io/badge/Live_Site-luminaw.co-407bff?style=for-the-badge&logo=astro&logoColor=white)](https://luminaw.co)
[![Blog](https://img.shields.io/badge/Blog-blog.luminaw.co-407bff?style=for-the-badge&logo=ghost&logoColor=white)](https://blog.luminaw.co)
[![TerraCore](https://img.shields.io/badge/TerraCore-terracoreapp.co-407bff?style=for-the-badge&logo=leaflet&logoColor=white)](https://terracoreapp.co)

## Table of contents

- [Stack](#stack)
- [Local setup](#local-setup)
  - [npm scripts](#npm-scripts)
- [Environment variables](#environment-variables)
- [Architecture](#architecture)
  - [Page composition](#page-composition)
  - [Design system](#design-system)
  - [Browser scripts](#browser-scripts)
  - [Legal pages](#legal-pages)
- [Testing](#testing)
- [Deploying to Vercel](#deploying-to-vercel)
  - [One-time setup](#one-time-setup)
  - [What's already in the repo](#whats-already-in-the-repo)
  - [Headers + cache](#headers--cache)
  - [Analytics consent](#analytics-consent)
- [SEO surface](#seo-surface)
- [Troubleshooting](#troubleshooting)
- [Roadmap / known gaps](#roadmap--known-gaps)
- [License](#license)
- [Contact](#contact)

Related docs: [CLAUDE.md](./CLAUDE.md) · [AGENTS.md](./AGENTS.md) · [DESIGN.md](./DESIGN.md) · [docs/ROADMAP.md](./docs/ROADMAP.md)

## Stack

| Layer     | Choice                                                                                                |
| --------- | ----------------------------------------------------------------------------------------------------- |
| Framework | Astro 6 (static output), TypeScript 5 (strict via `astro/tsconfigs`)                                  |
| UI        | Astro components + minimal islands. React 19 integration installed.                                   |
| i18n      | Astro locales — Spanish default (`/`), English (`/en/*`); dictionaries in `src/i18n/{es,en}.ts`       |
| Styling   | Tailwind CSS v4 (`@tailwindcss/vite`) + a single `global.css` BEM file                                |
| Type      | Cabinet Grotesk (display) + Switzer (body), via Fontshare CDN                                         |
| Form      | Own backend: Vercel Function `/api/contact` → Supabase (shared `public.leads`) + Brevo notification   |
| Analytics | Google Analytics 4, consent-gated by the cookies banner                                               |
| SEO       | `@astrojs/sitemap`, JSON-LD `@graph`, `robots.txt`, `llms.txt`                                        |
| Hosting   | Vercel (`vercel.json` + `api/` functions)                                                             |
| Tooling   | Prettier (+ prettier-plugin-astro, prettier-plugin-tailwindcss), ESLint 10 with `eslint-plugin-astro` |

## Local setup

```bash
git clone git@github.com:wavival/LP-Lumina-W.git
cd LP-Lumina-W
npm install
npm run dev                      # http://localhost:4321 (no /api functions)
npx vercel dev                   # site + the /api/contact Vercel Function
```

`npm run dev` serves the static site with HMR but does **not** run the Vercel Function in `api/`, so the contact form's `/api/contact` endpoint 404s. To exercise the form locally, run `npx vercel dev` (Vercel CLI, needs `vercel login` and `vercel link` once) with the backend env vars set (see [Environment variables](#environment-variables)), or test it on the PR's Vercel preview. GA4 only loads after user consent.

### npm scripts

| Script                 | What it does                                                      |
| ---------------------- | ----------------------------------------------------------------- |
| `npm run dev`          | Astro dev server with HMR (port 4321)                             |
| `npm run build`        | Static build to `dist/` + generates `sitemap-index.xml`           |
| `npm run preview`      | Serve the built `dist/` locally                                   |
| `npm run astro`        | Astro CLI passthrough (e.g. `npm run astro -- add <integration>`) |
| `npm run format`       | `prettier --write .`                                              |
| `npm run format:check` | `prettier --check .` (CI gate)                                    |

Node `>= 22.12.0` is enforced by `package.json` (`engines`), which Vercel also reads, and pinned in `.nvmrc` for CI.

## Environment variables

The **contact form backend** (`api/contact.ts`) requires server env vars. Copy `.env.example` → `.env` for local `npx vercel dev`, and set the keys in Vercel → Project → Settings → Environment Variables: the Supabase pair for **Production only** (stg and local have no database and answer 503 for a valid lead), the Brevo ones for production and previews. `.env` is gitignored — never commit real values.

| Var                         | Purpose                                                                  |
| --------------------------- | ------------------------------------------------------------------------ |
| `SUPABASE_URL`              | Shared production Supabase project URL (holds `public.leads`)            |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase **secret** key (server-only, bypasses RLS; not the publishable) |
| `BREVO_API_KEY`             | Brevo API key for the lead-notification email                            |
| `CONTACT_TO`                | Inbox that receives leads (`contact@luminaw.co`)                         |
| `CONTACT_FROM`              | Sender on the Brevo-verified domain (`no-reply@luminaw.co`)              |

The static front-end needs **no** env vars (`npm run dev` runs without any). Third-party IDs still hard-coded in the client:

| Where                                            | Value                       | Notes                                                              |
| ------------------------------------------------ | --------------------------- | ------------------------------------------------------------------ |
| `src/scripts/cookies.ts`                         | GA4 `G-RBNC0VP6D3`          | Loaded only after the user clicks **Accept** on the cookies banner |
| `src/components/ui/NavBar.astro`, `Footer.astro` | WhatsApp `+57 310 828 3088` | Floating FAB + footer social icons                                 |

If you migrate a client-side ID to env, prefix with `PUBLIC_` so Astro exposes it to client bundles, and update the matching reference in the script.

## Architecture

```
src/
├── pages/
│   ├── index.astro          es landing, composed in nav-anchored order
│   ├── productos.astro      /productos  · products overview page
│   ├── contacto.astro       /contacto   · standalone contact page
│   ├── terms.astro          /terms      · numbered sections + sticky TOC
│   ├── privacy.astro        /privacy    · numbered sections + sticky TOC
│   ├── cookies.astro        /cookies    · numbered sections + sticky TOC
│   ├── 404.astro
│   └── en/                  English twins: index, products, contact,
│                            terms, privacy, cookies (served under /en/*)
├── i18n/
│   ├── es.ts · en.ts        copy dictionaries (en typed : Dictionary)
│   └── utils.ts             locale + anchor-slug + path helpers
├── layouts/
│   └── Layout.astro         <head> SEO/OG/Schema.org @graph, hreflang,
│                            body shell, Loader, NavBar, Footer,
│                            CookiesBanner, WA FAB, cursor-glow div,
│                            global script imports
├── components/
│   ├── ui/                  NavBar, Footer, CookiesBanner, Loader, Icon
│   └── sections/            Hero, Fork, Problem, Agitation (stakes-band),
│                            Marquee, Solution (services), Process,
│                            Manifesto, WhyUs, TerraCore, FAQ, Contact,
│                            ProductsPage
├── scripts/                 nav · cookies · cursor · scrollAnimations ·
│                            faq · contact · loader
└── styles/
    └── global.css           single source of truth: tokens, @theme,
                             element resets, every component's BEM CSS

api/contact.ts                  contact-form backend (Vercel Function → /api/contact)
supabase/leads.sql              shared public.leads table DDL (identical in the 3 landings)
public/                         brand/, icons/, images/, videos/,
                                robots.txt, llms.txt
```

### Page composition

`src/pages/index.astro` mounts sections in a fixed order: Hero · Fork · Problem · Agitation · Marquee · Solution · Process · Manifesto · WhyUs · TerraCore · FAQ · Contact. Each section that appears in the navbar has an `id` matching a (locale-slugged) nav anchor and a `.ghost-num` — the faded **context word** top-right of the section header (the navbar label, e.g. Servicios / Proceso / Nosotros / Producto), not a numeral. The word comes from the locale dictionary so it translates automatically. Marquee, Manifesto, and the stakes-band sit between sections as decorative interleave, no anchor, no ghost word. Hero carries no ghost word.

NavBar is trimmed to four top-level items — `Servicios · Proceso · Producto▾ · Nosotros` plus the `Agenda llamada` CTA. Only `Producto▾` is a dropdown (hover-open on `(hover: hover) and (pointer: fine)` plus click-toggle for keyboard + touch); its items come from `nav.productMenu` in the dictionaries. Demoted sections (Inicio, Empieza, Problema, FAQ) stay reachable via scroll + Footer. Desktop (`.nav__links`) and mobile (`.nav__mobile`) markup is duplicated rather than shared.

### Design system

`src/styles/global.css` is the **single CSS file**, it carries Tailwind's `@theme` tokens, the `:root` design tokens (`--brand-blue #407bff` principal + `--brand-accent #f5a623` amber strategic accent, `--brand-dark #1b1f28`, `--bg-page #fafafa`, near-square radii `0/2/4px`, no shadows), the type stack (Cabinet Grotesk display + Switzer body), and every component's BEM class.

`.surface-dark` is the convention for dark sections: it flips `--bg-card`, `--text-primary`, `--text-muted`, and `--border-base` so children render without bespoke colors. `--border-strong` is **not** flipped (intentional), on dark, use `rgba(255,255,255,0.14)` explicitly.

The animated-underline pattern (`scaleX` + `transform-origin` swap) is reused for `.nav__link`, `.footer__col a`, `.service__cta`, and in-body legal anchors. **Buttons (`.btn-primary` / `.btn-secondary`) do not get this underline**, they're filled CTAs that look like normal buttons.

`translateX` is reserved for `@keyframes marquee` only. Other interactions use `translateY` (button active, form-field entrance, scroll fade-up) or opacity / `scaleX` (underlines, dropdowns).

See [DESIGN.md](./DESIGN.md) for the full token + component reference.

### Browser scripts

`src/scripts/*.ts` are vanilla TypeScript imported inline via `<script>` tags from `Layout.astro` (global) or the relevant section (e.g. FAQ imports its own script). They query the DOM by ID/class and bind listeners, nothing is reactive.

- **`nav.ts`**, burger toggle, the `Producto▾` dropdown group (`[data-nav-group]`), Escape closes everything.
- **`cookies.ts`**, gates GA4. Injects `gtag.js` and configs `G-RBNC0VP6D3` only after `Accept`. `localStorage` key `lw_cookies` = `accepted | rejected`.
- **`cursor.ts`**, `#cursor-glow` div lerps toward pointer at 0.18; hidden on coarse pointer or `prefers-reduced-motion`.
- **`scrollAnimations.ts`**, single IntersectionObserver, threshold 0.12, **unobserves after first hit**. `<noscript>` fallback forces `.animate-on-scroll` visible.
- **`contact.ts`**, POSTs JSON to the own backend `/api/contact` (Vercel Function → shared Supabase table `public.leads` with `product = 'luminaw'` + Brevo). Field IDs are `c-name / c-company / c-email / c-phone / c-need / c-stage / c-message / c-consent` (required consent checkbox); `need`/`stage` send stable English codes, not the translated label; sends `locale`/`source` metadata; hidden `website` honeypot. The server normalizes the email, sets `product` and `consent_at`, stores no IP, answers ok with `duplicate: true` for a repeated email and stores only in production.
- **`faq.ts`**, accordion open/close, single-open behavior.
- **`loader.ts`**, fills the progress bar on `window.load`, fades the loader and removes it from the DOM.

### Legal pages

`/terms`, `/privacy`, `/cookies` share a layout convention:

```html
<article class="legal">
  <header class="legal__head">…</header>
  <p class="legal__intro">…</p>
  <div class="legal__body">
    <nav class="legal__toc">…</nav>
    <!-- sticky at ≥1024px -->
    <div class="legal__content">
      <section id="sec-01" class="legal__section">…</section>
      …
    </div>
  </div>
</article>
```

The TOC is `position: sticky; top: 88px` on desktop and inline above content on mobile. Each page's frontmatter declares a `sections` array used to render the TOC, keep it in sync with the actual `<section>` order. Anchors are zero-padded (`#sec-01` … `#sec-10`).

## Testing

No test runner is configured. The current production bar is:

- Manual smoke: nav anchors land on the right section, the `Producto▾` dropdown works on hover + click, mobile burger opens, accordion expands, the language switcher swaps es ⇄ en, and the contact form submits to `/api/contact` (run `npx vercel dev`, or use the PR's Vercel preview).
- Build gate: `npm run build` must succeed (es + en pages + sitemap generated).
- Format gate: `npm run format:check` must pass.

When adding tests, Vitest + Astro's container API is the natural fit.

## Deploying to Vercel

Production is **Vercel**, deployed from `main`. Changes reach `main` only through PRs `dev -> stg -> main` (see `CLAUDE.md` § Git); every PR also gets a Vercel preview.

### One-time setup

1. **Import**: Vercel dashboard → _Add New… → Project_ → select this repo. The Astro preset is detected: build `npm run build`, output `dist`.
2. **Node version**: Vercel reads `engines.node` from `package.json` (`>= 22.12.0`).
3. **Environment variables**: set the contact-form keys (`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` for Production only; `BREVO_API_KEY`, `CONTACT_TO`, `CONTACT_FROM`) in _Project → Settings → Environment Variables_, or `/api/contact` answers `500 server_misconfigured` in production (see [Environment variables](#environment-variables)). Apply `supabase/leads.sql` once in the production Supabase project first.
4. **Custom domain**: _Project → Settings → Domains_ → add `luminaw.co` and follow the DNS instructions. SSL auto-provisions.

### What's already in the repo

- `vercel.json`, `/legal/* → /<page>` and `/sitemap.xml` redirects (301), security headers, cache rules.
- `api/contact.ts`, the contact-form backend, a Vercel Function served at `/api/contact` (see [Browser scripts](#browser-scripts)).
- `public/robots.txt`, `*` allowed + explicit allow for ~20 named AI crawlers (GPTBot, ClaudeBot, anthropic-ai, PerplexityBot, Google-Extended, etc.).
- `public/llms.txt`, `llmstxt.org`-style summary of brand, services, TerraCore, retainer pricing, contact, and a policy clause for LLM citation.
- `astro.config.mjs`, sitemap filter (excludes `/404`), `changefreq=monthly`, `priority=0.7`, fresh `lastmod` per build.

### Headers + cache

`vercel.json` sets `Strict-Transport-Security` (HSTS preload), `X-Frame-Options: SAMEORIGIN`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, and `Permissions-Policy: camera=(), microphone=(), geolocation=(), interest-cohort=()`. Static assets (`/_astro/*`, `/brand/*`, `/icons/*`, `/images/*`, `*.webp`, `*.png`, `*.svg`) ship with `Cache-Control: public, max-age=31536000, immutable`; video (`/videos/*`, `*.mp4`) gets 30 days; `robots.txt` / `llms.txt` / `sitemap-index.xml` get 1 hour.

There is **no Content-Security-Policy** set yet, adding one requires whitelisting Fontshare, Google Analytics, the `/api/contact` Function origin (and Supabase/Brevo it calls server-side), and the `data:` URIs the inline SVGs use. Open question for production hardening.

### Analytics consent

`src/components/ui/CookiesBanner.astro` + `src/scripts/cookies.ts` implement an opt-in flow:

1. First visit → banner shows after scrolling past 80 px, or after 8 s.
2. **Accept** → `localStorage['lw_cookies'] = 'accepted'`, GA4 (`G-RBNC0VP6D3`) script is injected and `gtag('config', …)` fires.
3. **Reject** → `localStorage['lw_cookies'] = 'rejected'`, no GA script is loaded.

The Cookies policy at `/cookies` documents this exact behavior, update both if you change it.

## SEO surface

- **`Layout.astro`** owns canonical / OG / Twitter meta, bilingual `hreflang` alternates (`es-CO` + `en` + `x-default`) plus `og:locale:alternate`, and a JSON-LD `@graph` with `ProfessionalService` (legal name _Lúmina W S.A.S_, address in Medellín, `sameAs` to Instagram + LinkedIn + blog), `WebSite`, and `WebPage` nodes.
- Verification meta tags for Google / Bing / Yandex / Facebook are placeholder comments inside `<head>`, paste IDs before deploy.
- `dist/sitemap-index.xml` → `dist/sitemap-0.xml` is regenerated each build.
- `<link rel="sitemap">` and `<link rel="alternate" type="text/plain" href="/llms.txt">` are advertised from the document head.

## Troubleshooting

| Symptom                                      | Fix                                                                                                                                                            |
| -------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Section anchor jumps under the navbar        | Each landing section already has `scroll-margin-top` via `.section`/`.legal__section`. If you add a new section, give it `scroll-margin-top: 88px` or larger.  |
| Ghost-num shows the wrong number             | They follow **navbar order**, not section order. Renumber across all numbered sections after reordering.                                                       |
| New CTA gets a double underline              | Add the anchor class to the `a.btn-…, a.<class>` reset block near the top of `global.css` (~lines 130–161).                                                    |
| `.animate-on-scroll` content stays invisible | The IntersectionObserver in `scrollAnimations.ts` only triggers for elements present at script time. Re-running it for newly mounted elements isn't supported. |
| Contact form returns 4xx / 404               | `/api/contact` only runs under `npx vercel dev` or on Vercel (not `astro dev`). Check the backend env vars are set and the `c-*` field IDs match `contact.ts`. |
| GA never fires                               | The user has to click **Accept** first. Inspect `localStorage['lw_cookies']`.                                                                                  |
| Sticky legal TOC overlaps the nav            | TOC uses `top: 88px` to clear the 64 px nav + breathing room. If the nav grows, bump that value.                                                               |

## Roadmap / known gaps

Pending work, decisions and known gaps live in [docs/ROADMAP.md](docs/ROADMAP.md).

## License

Licensed under the **MIT License**, with the following clarification:

- **Clone**: You can clone this repository freely.
- **Fork**: You can fork and create your own version.
- **Contribute**: Pull requests and contributions are welcome.
- **Learn**: Use this code to study and learn the editorial Astro + Tailwind v4 architecture.
- **Modify**: Adapt the code to your needs.
- **Attribution**: Please credit the original author (Valentina Ramírez / @wavival).

This is the **marketing site** of Lúmina W S.A.S. The code is open; **the copy, branding, logo, and visual identity are not**, please replace them when forking. See the [LICENSE](./LICENSE) file for the full text.

Copyright © 2026 Lúmina W S.A.S · Valentina Ramírez.

## Contact

![Banner principal](public/brand/og-image.png)

<h3 align="left">
  <img src="public/brand/logo-w-sm.png" width="48px" valign="middle">
  Valentina Ramírez • @wavival
</h3>

> Thanks for getting here. Let's build great things.

[![Site](https://img.shields.io/badge/Site-luminaw.co-407bff?style=for-the-badge&logo=astro&logoColor=white)](https://luminaw.co)
[![Email](https://img.shields.io/badge/Email-contact@luminaw.co-407bff?style=for-the-badge&logo=gmail&logoColor=white)](mailto:contact@luminaw.co)
[![WhatsApp](https://img.shields.io/badge/WhatsApp-+57_310_828_3088-407bff?style=for-the-badge&logo=whatsapp&logoColor=white)](https://wa.me/573108283088)
[![LinkedIn](https://img.shields.io/badge/LinkedIn-lumina--w-407bff?style=for-the-badge&logo=linkedin&logoColor=white)](https://linkedin.com/company/lumina-w)
[![Instagram](https://img.shields.io/badge/Instagram-@luminaw.co-407bff?style=for-the-badge&logo=instagram&logoColor=white)](https://instagram.com/luminaw.co)

Última revisión: 2026-09-23
