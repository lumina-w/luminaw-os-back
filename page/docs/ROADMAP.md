# Roadmap: Lúmina W landing

> Last updated: 2026-11-08

What is pending. Items marked "decision" need the owner (product or legal) before any code changes.

## Contents

<!-- toc -->

- [Copy against code](#copy-against-code)
- [Legal pages (decision, needs legal review)](#legal-pages-decision-needs-legal-review)
- [Contact flow](#contact-flow)
- [Tooling](#tooling)
- [Security and SEO](#security-and-seo)
- [Code](#code)

<!-- tocstop -->

## Copy against code

- [ ] Decision: the contact step says "Recibes confirmación inmediata por correo" (es) and "immediate confirmation by email" (en), but the form only posts the lead to Lúmina W OS and nothing in this repo sends the lead an email. Either have Lúmina W OS send the confirmation, or change the copy in `src/i18n/es.ts` and `src/i18n/en.ts`.
- [ ] Decision: the SaaS process promises support "8x5, 12x6 o 24x7. SLA explícito" and "disponibilidad garantizada con SLA explícito", while the Terms say the provider does not guarantee 24/7 availability and that SaaS has its own terms, which are not in this repository.
- [ ] Decision: product status. TerraCore and OKroot are `live` in the dictionaries with the label "Preventa activa", the Fork says TerraCore "ya existe. Úsalo desde hoy", and the FAQ says "estamos en preventa". Pick one wording per product.
- [ ] Decision: the retainer price, weekly hours, extra hours and cancellation terms are in the Terms and in `public/llms.txt` but not on the landing. Decide if the landing should show them.
- [ ] Align `public/llms.txt` with the landing: it lists three phases (Discovery, Build, Launch) while the landing has four (Discovery, Design and build, Launch, Operate), and its stack line (Django, AWS, Railway) is not backed by this repository.

## Legal pages (decision, needs legal review)

- [ ] The Cookies policy lists technical cookies for session, remembering the decision and CSRF protection. The site sets no cookies: the decision is in `localStorage` (`lw_cookies`).
- [ ] The Cookies policy mentions IP anonymization and limited retention for Analytics. `src/scripts/cookies.ts` applies none of those settings.
- [ ] The Privacy page lists the IP address as collected technical data. The form stores no IP.
- [ ] The Privacy page lists retention periods (24 months for leads that do not convert, and others) that nothing in this repo enforces; leads are stored by Lúmina W OS, so retention has to be enforced there.
- [ ] The processors list names AWS, Google Cloud, Cloudflare and Railway. The code uses Vercel, Cloudflare Turnstile, Lúmina W OS (leads), Google Analytics and Fontshare. Fontshare should be named.
- [ ] Remove the stray em dashes and en dashes from `terms.astro` and `privacy.astro` (project rule: no dashes in UI copy).

## Contact flow

- [ ] The form always fails on stg and preview deployments (the lead endpoint and Turnstile are set only in production builds, so it shows the generic error). Show a clearer message there, or point stg at a non-production Lúmina W OS.
- [ ] `en/contact.astro` and `contacto.astro` hardcode the page title and description; move them into the dictionaries.
- [ ] Update `supabase/leads.sql` to match the live `public.leads` schema. On 2026-11-08 the migration `wavival_quote_leads` (source: wavival.dev, `supabase/migrations/20261108120000_wavival_quote_leads.sql`) was applied to the shared Supabase project `db-luminaw-terracore-okroot-pages`, so the copy in this repo no longer describes the real table. What changed:
  - `leads_product_check` now accepts `'terracore'`, `'okroot'`, `'luminaw'` and `'wavival'`.
  - The `leads_product_email_key` constraint (UNIQUE on `product, email`) was replaced by the partial unique index `leads_product_email_unique_idx` on `(product, email) where product <> 'wavival'`. Nothing changes for this product: a repeated email still returns 409 from the Postgres error code `23505`.
  - New columns: `services text[]`, `country text` (check: ISO-2 code), `geo_country text`, `budget_range text`, `currency text` (check: `COP` or `USD`), `how_found text`, `preferred_channel text`, `timeline text`, `status text not null default 'new'` (check: `new`, `contacted`, `qualified`, `proposal`, `won`, `lost`), `contacted_at timestamptz`, `notes text`.
  - New indexes: `leads_product_created_at_idx` and `leads_product_status_idx`.
  - RLS stays enabled with no policies, and the grants to `anon` and `authenticated` stay revoked.
  - Pending: rewrite `supabase/leads.sql` so it reflects the real schema. The file is byte-identical in terracore-page, okroot-page and luminaw-page, so update the three copies in the same task. No change to the form or API code.

## Tooling

- [ ] ESLint 10 only reads flat config; `.eslintrc.mjs` is the legacy name, and there is no `lint` script or CI step. Migrate to `eslint.config.mjs` and add `npm run lint` to `ci.yml`.
- [ ] No test runner. Vitest with Astro's container API is the natural fit when the surface grows.
- [ ] Store a Lighthouse run (or add it to CI). The target of 95 is documented but no score is measured.
- [ ] `vercel.json` has a 30-day cache rule for `/videos`; there is no `/videos` directory.
- [ ] `og-image.png` is declared 1200 by 800; the Open Graph size is 1200 by 630.

## Security and SEO

- [ ] No Content-Security-Policy. Add it to `vercel.json` once the allowlists for Fontshare, Google Analytics, Cloudflare Turnstile and the Lúmina W OS lead API are settled.
- [ ] Verification IDs for Google Search Console and Bing Webmaster are placeholders in `Layout.astro`.
- [ ] `twitter:site` is the author's personal handle (`@wavival0`), not the company's.
- [ ] Hreflang covers `es-CO`, `en` and `x-default`; add pairs if other markets open.

## Code

- [ ] React is a dependency (`@astrojs/react`, `react`, `react-dom`) but `react()` is not registered and nothing renders React. Drop the packages or register the integration when the first island appears.
- [ ] `global.css` still has `box-shadow` on a few focus rings and states (the rule says no shadows). Decide whether the rule or the code changes.
