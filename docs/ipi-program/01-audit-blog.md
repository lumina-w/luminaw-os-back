# 01. Audit: Blog W (blog-w) and corporate site context (luminaw-page, luminaw-docs)

Phase: read-only integration audit for Lumina OS. Audited ref: `origin/main` of each repo. The blog is not a paid product, so sections 7 to 9 and 11 are answered as "not applicable" with evidence of absence. The commercial value of these systems is top-of-funnel: newsletter subscribers, leads, registered readers, engagement and attribution toward the products.

## 1. Summary

- `[VERIFIED]` blog-w is a Next.js 15 App Router app with Prisma 6 on PostgreSQL (Supabase), NextAuth v4 (JWT sessions), Brevo for email and newsletter, Supabase Storage for images, deployed on Vercel (`blog-w:package.json:8`, `blog-w:prisma/schema.prisma:1-14`, `blog-w:docs/DEPLOY.md:5`).
- `[VERIFIED]` There is no paid product surface: no plan, subscription, payment, trial or invoice model or provider SDK in the schema or dependencies (`blog-w:prisma/schema.prisma`, `blog-w:package.json:15-31`). Monetization is only an optional future phase (`blog-w:ROADMAP.md:81-85`).
- `[VERIFIED]` Newsletter subscribers are NOT stored in the blog database: `POST /api/newsletter` writes directly to a Brevo contact list per language (`blog-w:src/app/api/newsletter/route.ts:20`, `blog-w:src/lib/brevo.ts:195-205`). Brevo is the only source of truth for subscribers.
- `[VERIFIED]` Registered readers/authors live in Prisma `User` with engagement tables (`Post`, `Comment`, `Like`, `Favorite`, `Follow`, `Notification`). Admin is a single account identified by the `ADMIN_EMAIL` env var, no role column (`blog-w:src/lib/auth.ts:20-23`).
- `[VERIFIED]` Page views are not stored server-side. Analytics is GA4 (consent-gated, cross-domain linker to luminaw.co, terracoreapp.co, okroot.co) and optional Vercel Web Analytics (`blog-w:src/lib/analytics.ts:11,70`, `blog-w:src/app/layout.tsx:137,140`).
- `[VERIFIED]` Outbound attribution exists: `withUtm()` adds `utm_source=blog&utm_medium=referral` plus campaign/content to links toward luminaw.co, TerraCore and OKroot, and GA4 events `product_cta_click`, `newsletter_signup`, `language_switch` are emitted (`blog-w:src/lib/analytics.ts:29-46`, `blog-w:src/app/products/page.tsx:71-78`). Mikairo is absent from product links and cross-domain list.
- `[VERIFIED]` No webhooks (inbound or outbound), no internal/service API, no API keys or HMAC. Only GitHub Actions schedules for repo hygiene and promotion (`blog-w:src/lib/api.ts:58-61`, `blog-w:.github/workflows/delete-merged-branches.yml:7`, `promote-dev-to-stg.yml:8`).
- `[VERIFIED]` luminaw-page (corporate site) captures B2B leads through one Vercel Function `api/contact.ts` into a Supabase table `public.leads` shared with the TerraCore and OKroot landings (`luminaw-page:api/contact.ts:9-12,200-209`, `luminaw-page:supabase/leads.sql:3-8`). This is the most valuable commercial dataset found in this scope.
- `[INFERRED]` The committed `leads.sql` is stale: the repo's own roadmap documents that the live table gained a sales pipeline (`status` new/contacted/qualified/proposal/won/lost, `contacted_at`, `notes`, `budget_range`, `currency`, etc.) and a fourth writer (`wavival`) (`luminaw-page:docs/ROADMAP.md:29-35`). Live schema must be confirmed.
- `[VERIFIED]` Integration-relevant gaps: no inbound UTM/referrer capture on blog signups or on leads (only page path), no rate limiting or origin check on `luminaw-page` `/api/contact`, and OAuth tokens stored in plaintext in blog `Account`.

## 2. Repositories and scope audited

| Repo | Ref audited | What it is |
|---|---|---|
| `blog-w` (`/home/wavival/Projects/luminaw/luminaw/blog-w`) | `origin/main` @ `255ce99` (2026-11-12, "promote stg to main") | Bilingual (es/en) community blog at `blog.luminaw.co`: accounts, curated posts, comments, likes, saves, follows, newsletter, admin panel. Main focus. |
| `luminaw-page` | `origin/main` @ `fe65b98` (2026-12-01) | Astro corporate site `luminaw.co` with one Vercel Function for the contact form and the shared `public.leads` DDL. Context only. |
| `luminaw-docs` | `origin/main` @ `0b1d554` (2026-12-01) | Organization docs (context, changelog, roadmap, secrets inventory). Context only. |

Material differences noted:
- `[VERIFIED]` `blog-w` `origin/dev` is one commit ahead of `origin/main` (`75fa347 ci(ci): add product quality gate`), touching only `.github/workflows/ci.yml` and a new `product-ci.yml`. `origin/stg` equals `origin/main` in content. Same pattern in `luminaw-page` (`origin/dev` adds `product-ci.yml`).
- `[VERIFIED]` The local `blog-w` working tree is on `feature/terminal-command-post`, older than `origin/main` (45 files differ, mostly deleted images/banner specs) plus a dirty tree. Not used for findings.
- `[VERIFIED]` `luminaw-page` local clone is on `dev` with untracked `.claude/worktrees/`. Not used for findings.

## 3. Stack and backend architecture

- `[VERIFIED]` Next.js `^15.1.0`, React 19, TypeScript, Tailwind 4 (`blog-w:package.json:22-24,41-42`). App Router under `src/app`; route handlers in `src/app/api/**/route.ts`; mutations also through Server Actions (`src/app/admin/actions.ts`, `src/app/auth/actions.ts`, `src/app/me/actions.ts`).
- `[VERIFIED]` Data: Prisma `^6.3.0` with PostgreSQL. Runtime uses the pooled connection (`DATABASE_URL`, pgbouncer) and migrations use `DIRECT_URL` (`blog-w:prisma/schema.prisma:1-10`). 7 migrations in `prisma/migrations/` (2026-09-21 to 2026-10-01).
- `[VERIFIED]` Layout is `force-dynamic` (every page server-rendered per request, needed for CSP nonces) (`blog-w:docs/DEPLOY.md:37-39`, `blog-w:src/lib/security-headers.ts:36-38`).
- `[VERIFIED]` External services: Brevo SDK `@getbrevo/brevo` (transactional + campaigns + contacts) (`blog-w:src/lib/brevo.ts:1-12`); Supabase JS for Storage only (`blog-w:src/lib/storage.ts:3,21`); Anthropic Messages API via `fetch` for automatic post translation (`blog-w:src/lib/translate.ts:42-54`); GitHub API to verify OAuth emails (`blog-w:src/lib/auth.ts:133-141`).
- `[VERIFIED]` Content: Markdown posts under `content/posts/<lang>/*.md` are synced into the `Post` table on production builds by `prisma/import-posts.mjs` (`blog-w:package.json:8`, `blog-w:docs/DEPLOY.md:26-30`).
- `[VERIFIED]` luminaw-page: Astro 6 static site plus one zero-dependency Vercel Function using `fetch` against Supabase REST and Brevo HTTP (`luminaw-page:api/contact.ts:1-5`, `luminaw-page:package.json:16-26`).

## 4. API structure, organization and versioning

- `[VERIFIED]` No versioning, no OpenAPI/schema generation. Routes are documented by hand in `blog-w:docs/API.md`.
- `[VERIFIED]` Route handlers on `origin/main` (all under `/api`, no locale prefix):

| Route | Methods | Access | Reference |
|---|---|---|---|
| `/api/auth/[...nextauth]` | NextAuth | public (auth flows) | `src/app/api/auth/[...nextauth]/route.ts` |
| `/api/posts` | GET (public, 12/page, `X-Total-Count`), POST (session) | mixed | `src/app/api/posts/route.ts:12,21` |
| `/api/posts/[id]` | PATCH (author), DELETE (author or admin) | session | `src/app/api/posts/[id]/route.ts:34,65` |
| `/api/comments` | POST | session | `src/app/api/comments/route.ts:14` |
| `/api/comments/[id]` | DELETE | session | `src/app/api/comments/[id]/route.ts:9` |
| `/api/likes`, `/api/favorites` | POST, DELETE | session | `src/app/api/likes/route.ts:12,47`, `src/app/api/favorites/route.ts:13,58` |
| `/api/follow/[userId]` | POST, DELETE | session | `src/app/api/follow/[userId]/route.ts:14,52` |
| `/api/newsletter` | POST | public, rate limited | `src/app/api/newsletter/route.ts:9` |
| `/api/search` | GET | public, 120/min/IP | `src/app/api/search/route.ts:10` |
| `/api/upload` | POST multipart | session | `src/app/api/upload/route.ts:18` |
| `/api/locale` | GET (redirect helper) | public | `src/app/api/locale/route.ts:16` |
| `/feed.xml` | GET RSS | public | `src/app/feed.xml/route.ts` |

- `[VERIFIED]` Admin operations are Server Actions, not REST: approve/reject posts and comments, featured toggle, retranslate, invitations, suspend/reactivate/delete users, send newsletter campaign (`blog-w:src/app/admin/actions.ts:32-365`).
- `[VERIFIED]` No internal or machine-to-machine endpoint exists. The code states explicitly: "no webhooks ni API pública de escritura" (`blog-w:src/lib/api.ts:58-61`, `blog-w:docs/SECURITY.md:144-145`).
- `[VERIFIED]` luminaw-page exposes only `POST /api/contact` (other methods 405 by Vercel) (`luminaw-page:api/contact.ts:7,116`).

## 5. Authentication and authorization

- `[VERIFIED]` NextAuth v4 with JWT session strategy and Prisma adapter (customized `createUser`, `getUserByEmail`, `linkAccount`) (`blog-w:src/lib/auth.ts:35-82,160-162`).
- `[VERIFIED]` Providers: Credentials (bcrypt via `src/lib/password.ts`), Google, GitHub, LinkedIn OIDC, each enabled only when its env vars exist; all OAuth providers use `allowDangerousEmailAccountLinking: true`, mitigated by requiring provider-verified email in the `signIn` callback (`blog-w:src/lib/auth.ts:84-128,210-222`).
- `[VERIFIED]` Account lockout: 5 failed logins lock for 15 minutes (`User.failedLoginCount`, `User.lockedUntil`), plus per-IP login rate limit 30/15 min fail-closed (`blog-w:src/lib/auth.ts:17-18,149-158,183-189`, `blog-w:src/lib/rate-limit.ts:40`).
- `[VERIFIED]` Session revocation: `User.sessionVersion` is copied into the JWT (`sv`); `getCurrentUser()` re-reads the user from the DB on every request and treats suspended users or stale `sv` as anonymous (`blog-w:src/lib/session.ts:22-46`).
- `[VERIFIED]` Authorization: single admin defined by env var `ADMIN_EMAIL` (`isAdminEmail`), no roles table/column (`blog-w:src/lib/auth.ts:20-23`, `blog-w:src/lib/session.ts:58-70`). Admin pages call `requireAdmin()`, admin Server Actions call `requireAdminAction()` (`blog-w:src/app/admin/actions.ts:26-30`, `blog-w:src/app/admin/page.tsx:51`, `blog-w:src/app/admin/users/page.tsx:31`). Authors can only edit their own posts (`docs/API.md:84-88`).
- `[VERIFIED]` Tenant isolation: not applicable (single-tenant blog).
- `[VERIFIED]` Verification, reset and invitation tokens are stored as SHA-256 hashes (`blog-w:prisma/schema.prisma:68,233-235`, `blog-w:src/lib/tokens.ts`).
- `[VERIFIED]` No service-to-service, API key, or HMAC mechanism exists in either repo.
- `[VERIFIED]` luminaw-page has no auth; its function writes to Supabase with the service role key (bypasses RLS) (`luminaw-page:api/contact.ts:188-209`).

## 6. Users, customers and organizations model

Blog (`blog-w:prisma/schema.prisma`), all `[VERIFIED]`:

- `User` (lines 16-63): `id` (cuid), `email` (unique), `username` (unique), `name`, `avatar`, `headline`, `bio`, `links` (Json), `emailVerified`, `passwordHash`, `failedLoginCount`, `lockedUntil`, `suspendedAt`, `suspendedReason`, `sessionVersion`, `locale` (default `es`), legacy `inviteToken`/`inviteExpires` (unused), `createdAt`, `updatedAt`. Relations: `accounts`, `sessions`, `posts`, `comments`, `favorites`, `likes`, `followers`, `following`, `notifications`. No `lastLoginAt`, no organization/company, no consent fields, no acquisition source.
- `Invitation` (69-78): `email` (unique), `token` (hash), `used`, `userId`, `createdBy`, `createdAt`, `expiresAt`.
- `Account` (205-222): NextAuth OAuth link with `provider`, `providerAccountId`, and `refresh_token`, `access_token`, `id_token` in plaintext columns.
- `Session` (224-231), `VerificationToken` (236-242): adapter tables (sessions are JWT, so `Session` is likely unused, `[INFERRED]` from `session: { strategy: 'jwt' }` at `src/lib/auth.ts:162`).
- There is no Organization/Account-as-customer/Tenant concept. A blog `User` is a reader or author, not a paying customer. Newsletter subscribers are not users (Brevo only, see section 10).

luminaw-page (`luminaw-page:supabase/leads.sql:33-52`), `[VERIFIED]` for the committed DDL:
- `public.leads`: `id` uuid, `created_at`, `product` (check `terracore|okroot|luminaw`), `email`, `name`, `consent_at`, `phone`, `company`, `message`, `source` (page path), `locale`, `user_agent`, `region`, `operation_size`, `need`, `stage`; unique `(product, email)`. A lead is a prospective B2B customer with a `company` string, not a normalized organization.
- `[INFERRED]` Live schema differs (documented in `luminaw-page:docs/ROADMAP.md:29-35`): product check adds `wavival`; unique replaced by a partial index excluding `wavival`; new columns `services`, `country`, `geo_country`, `budget_range`, `currency` (COP/USD), `how_found`, `preferred_channel`, `timeline`, `status` (`new|contacted|qualified|proposal|won|lost`, default `new`), `contacted_at`, `notes`. `[PENDING]` confirm against the live Supabase project.

## 7. Plans, subscriptions, payments and billing model

- `[VERIFIED]` Not applicable. No model, enum or field for plans, prices, subscriptions, invoices, currency or amounts in `blog-w:prisma/schema.prisma` (11 models: User, Invitation, Post, Comment, Favorite, Like, Follow, Notification, Account, Session, VerificationToken, RateLimit). A `git grep` for `stripe|wompi|subscription|trial|plan` over `src`, `prisma`, `docs` returned no billing code.
- `[VERIFIED]` Only future intent: "Fase 4: Monetización (opcional, T2 2027 en adelante)" (`blog-w:ROADMAP.md:81-85`).
- `[INFERRED]` Only commercial-intent fields near this topic are in the live `public.leads` (`budget_range`, `currency`), written by wavival.dev, not by the audited repos.

## 8. Subscription states and lifecycle

- `[VERIFIED]` Not applicable for billing. Lifecycle-like state machines that exist:
  - `Post.status`: `draft`, `pending`, `published`, `rejected` (`blog-w:prisma/schema.prisma:93-95`), with `submittedAt`, `reviewedAt`, `publishedAt`, `reviewNote`.
  - `Comment.status`: `published`, `pending`, `rejected` (`schema.prisma:137-140`).
  - `User` account state: active, unverified (`emailVerified` null), locked (`lockedUntil`), suspended (`suspendedAt`) (`schema.prisma:27-43`).
  - Newsletter subscription state lives in Brevo (subscribed/unsubscribed via `{{ unsubscribe }}` tag) (`blog-w:src/lib/newsletter.ts:8-9`); `[PENDING]` Brevo dashboard to verify blocklist/unsubscribe data.
  - `[INFERRED]` Lead pipeline `status` in live `public.leads` (see section 6).

## 9. Free trials

- `[VERIFIED]` Not applicable. No trial concept in either repo (no fields, no copy-driven logic in `src/`).

## 10. User activity tracking

- `[VERIFIED]` No `lastLoginAt`/`lastSeenAt` on `User`; no audit log table; admin actions (suspend, delete, approve) are not persisted as events beyond the resulting row state (`suspendedAt`, `reviewedAt`, `moderatedAt`) (`blog-w:prisma/schema.prisma`).
- `[VERIFIED]` In-DB engagement signals with timestamps: `Post.createdAt/publishedAt`, `Comment.createdAt`, `Like.createdAt`, `Favorite.createdAt`, `Follow.createdAt`, `Notification.createdAt/read`, `User.createdAt`.
- `[VERIFIED]` No page view counter or view table. Page views are client-side only:
  - GA4 loaded only after cookie consent, `page_view` sent per route with `content_language` (`blog-w:src/components/CookieConsent.tsx:75-83`), linker for `luminaw.co`, `terracoreapp.co`, `okroot.co` (`blog-w:src/lib/analytics.ts:11,70`). Enabled only when `NEXT_PUBLIC_GA_MEASUREMENT_ID` is set (`blog-w:src/app/layout.tsx:30,137`).
  - Vercel Web Analytics, cookieless, only if `NEXT_PUBLIC_VERCEL_ANALYTICS === 'true'` (`blog-w:src/app/layout.tsx:140`). ROADMAP lists enabling it as pending (`blog-w:ROADMAP.md:63`), so `[PENDING]` whether it is on in production.
- `[VERIFIED]` Custom GA4 events: `newsletter_signup` (`src/components/Newsletter.tsx:28`), `product_cta_click` with `product`, `location` (`src/app/products/page.tsx:71-78`), footer tracked links (`src/components/Footer.tsx:52-77`), `language_switch` (`src/components/LanguageSwitch.tsx:31`).
- `[VERIFIED]` Outbound UTM: `withUtm()` sets `utm_source=blog`, `utm_medium=referral`, `utm_campaign` (`blog_products`, `blog_footer`, `blog_nav`), `utm_content` (product id or slot) (`blog-w:src/lib/analytics.ts:29-46`, `src/components/Nav.tsx:76`, `src/components/Footer.tsx:53,69`).
- `[VERIFIED]` Inbound attribution is not captured: registration, newsletter signup and comments do not store `utm_*` or referrer (`src/app/api/newsletter/route.ts:16-20` only reads `email`).
- `[VERIFIED]` luminaw-page: GA4 with a hardcoded measurement id loaded after consent stored in `localStorage` (`luminaw-page:src/scripts/cookies.ts:12-28,61-64`); its `gtag('config')` sets no cross-domain `linker` (line 27), so the blog-side linker is one-directional. No UTM appended to outbound product links (no `utm` match in `src/`). Leads store `source` as page path only (`luminaw-page:api/contact.ts:93-109`), and the client sends `window.location.pathname` (`src/scripts/contact.ts:84`): landing UTMs are lost.
- `[PENDING]` Whether the blog's GA4 property is the same as luminaw.co's (the env doc recommends it, `blog-w:.env.local.example:89-95`); requires GA admin access.

## 11. Payment provider integrations

- `[VERIFIED]` None. No payment SDK in `blog-w:package.json:15-31` or `luminaw-page:package.json:16-26`; no payment routes.
- Non-payment providers for reference: Brevo (email, contacts, campaigns), Supabase (Postgres, Storage), Anthropic (translation), Google/GitHub/LinkedIn (OAuth), Vercel, GA4.

## 12. Webhooks and events

- `[VERIFIED]` Inbound webhooks: none (`blog-w:src/lib/api.ts:58-61`; route list in section 4). Brevo unsubscribe/bounce events are not received by the blog, so local state never learns about unsubscribes.
- `[VERIFIED]` Outbound webhooks/events: none. Side effects are synchronous calls to Brevo (transactional email, campaign create+send) and in-app `Notification` rows (`blog-w:src/lib/brevo.ts:36-61,170-191`, `src/lib/notify.ts`).
- `[VERIFIED]` Idempotency: likes/favorites/follows are idempotent via unique constraints (`schema.prisma:160,172,184`, `docs/API.md:124-126`); newsletter resend protected by `Post.newsletterSentAt` unless `resend` is checked (`src/app/admin/actions.ts:347-359`). Leads dedupe by `(product, email)` 409 handling (`luminaw-page:api/contact.ts:198-227`).

## 13. Scheduled jobs and async processing

- `[VERIFIED]` No application cron (no `vercel.json` in blog-w, no Vercel cron, no queue). Background work is in-request "fire and forget": automatic translation after publish (`blog-w:src/lib/translations.ts:104`), probabilistic purge of expired `RateLimit` rows (2% of calls) (`blog-w:src/lib/rate-limit.ts:86-91`).
- `[VERIFIED]` GitHub Actions schedules (repo hygiene only): `delete-merged-branches.yml` cron `30 4,16 * * *`, `promote-dev-to-stg.yml` cron `0 10 * * *`, in both blog-w and luminaw-page.
- `[VERIFIED]` Build-time job: production `vercel-build` runs `prisma migrate deploy` and `import-posts.mjs` (`blog-w:package.json:8`).
- `[VERIFIED]` `public.leads` has no TTL/cleanup job (`luminaw-page:docs/ROADMAP.md:20`).

## 14. Infrastructure and deployment

- `[VERIFIED]` Hosting: Vercel for both; branch flow `dev -> stg -> main`, `main` is production, previews per PR (`blog-w:docs/DEPLOY.md:5-15`; `luminaw-docs:context-2026-11-29.md:10-12`). Domains: `blog.luminaw.co`, `luminaw.co`.
- `[VERIFIED]` Database: Supabase PostgreSQL for blog (pooled + direct). Only production runs migrations; previews only compile (`blog-w:docs/DEPLOY.md:26-33`).
- `[VERIFIED]` luminaw-page stores leads only when `VERCEL_ENV === 'production'`; stg/preview answer `503 storage_disabled`; there is no staging leads DB (`luminaw-page:api/contact.ts:180-186`, `supabase/leads.sql:8`).
- `[PENDING]` Whether blog's Supabase project is the same project as the shared leads project. The leads project is named in `luminaw-page:docs/ROADMAP.md:29`; blog's project id is only in Vercel env.
- `[VERIFIED]` CI: `ci.yml` runs `npm ci`, lint, test, build on self-hosted runners `[self-hosted, build, lumina-w]` plus shared gitleaks; other workflows are thin callers to `lumina-w/agents@v4` (commitlint, PR title, base validation, Claude review/dev agent, automerge, release) (`blog-w:.github/workflows/ci.yml:17-50`).
- Env var names, blog-w (`blog-w:.env.local.example`): `DATABASE_URL`, `DIRECT_URL`, `NEXTAUTH_SECRET`, `NEXTAUTH_URL`, `ADMIN_EMAIL`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GITHUB_ID`, `GITHUB_SECRET`, `LINKEDIN_CLIENT_ID`, `LINKEDIN_CLIENT_SECRET`, `BREVO_API_KEY`, `BREVO_SENDER_EMAIL`, `BREVO_SENDER_NAME`, `BREVO_NEWSLETTER_SENDER_EMAIL`, `BREVO_NEWSLETTER_SENDER_NAME`, `BREVO_NEWSLETTER_LIST_ID`, `BREVO_NEWSLETTER_LIST_ID_EN`, `ANTHROPIC_API_KEY`, `TRANSLATION_MODEL`, `NEXT_PUBLIC_GA_MEASUREMENT_ID`, `NEXT_PUBLIC_VERCEL_ANALYTICS`, `MODERATION_BLOCKED_TERMS`, `MODERATION_MAX_LINKS`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_STORAGE_BUCKET`, `TEST_DATABASE_URL`; platform `VERCEL_ENV`. Actions secrets: `GITLEAKS_LICENSE`, `CLAUDE_CODE_OAUTH_TOKEN`, `DEV_STANDARDS_DEPLOY_KEY`, `PROMOTE_TOKEN`.
- Env var names, luminaw-page (`luminaw-page:.env.example`): `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `BREVO_API_KEY`, `CONTACT_TO`, `CONTACT_FROM`.

## 15. Existing security controls

blog-w, all `[VERIFIED]`:
- CSRF/origin: `rejectCrossOrigin()` on every mutating `/api` route except `/api/auth/*` (NextAuth CSRF), fail-closed on foreign `Origin`/`Sec-Fetch-Site` (`src/lib/api.ts:39-70`). Server Actions protected by Next.
- Rate limiting: DB-backed atomic fixed-window limiter (`RateLimit` table), per IP/email/user, fail-closed for credential/token actions; limits table at `src/lib/rate-limit.ts:32-57`; IP from `x-forwarded-for` validated with `isIP`, fallback fingerprint (`rate-limit.ts:140-147`).
- Headers: HSTS 2y, nosniff, `X-Frame-Options: DENY`, Referrer-Policy, Permissions-Policy, COOP (`src/lib/security-headers.ts:8-19`); per-request nonce CSP with `strict-dynamic` for pages (`security-headers.ts:49-69`, `src/middleware.ts:57-73`); locked CSP and `Cache-Control: private, no-store` on `/api/*` (`next.config.ts:27-34`).
- Content: Markdown rendered with `rehype-sanitize` (`package.json:28`, `src/lib/markdown.ts`); email HTML escaped (`src/lib/newsletter.ts:55-71`); uploads verified by magic bytes and size caps, re-encoded (`src/app/api/upload/route.ts:13-34`).
- Comment moderation heuristics (`src/lib/moderation.ts`, env `MODERATION_*`).
- Secrets: env-only, gitleaks in CI (`ci.yml:43-50`). Documented open risks: `secrets: inherit` to mutable `@v4` workflows, `claude.yml` without workflow-level `permissions` (`docs/SECURITY.md:201-210`).
- No error monitoring (`ROADMAP.md:62`). Logging is `console.*` to Vercel logs.

luminaw-page:
- `[VERIFIED]` Honeypot field, strict validation and enum checks, server-set `product` and `consent_at`, no IP stored, errors logged without body (`api/contact.ts:127-178,223-224`).
- `[VERIFIED]` RLS enabled with no policies and grants revoked from `anon`/`authenticated` on `public.leads` (`supabase/leads.sql:27-31,54-58`).
- `[VERIFIED]` Missing: no rate limit, no Origin check, no CAPTCHA on `/api/contact`; no CSP (`luminaw-page:docs/ROADMAP.md:47`); headers set in `vercel.json:21-41`.

## 16. Commercial data available for tracking

| Metric / datum | Source (model.field) | Availability |
|---|---|---|
| Registered readers count, signups over time | blog `User.createdAt` | VERIFIED |
| Verified vs unverified accounts | blog `User.emailVerified` | VERIFIED |
| Signup method (password vs OAuth provider) | blog `User.passwordHash` (null = OAuth only), `Account.provider` | VERIFIED |
| Suspended accounts | blog `User.suspendedAt`, `suspendedReason` | VERIFIED |
| Reader locale | blog `User.locale` | VERIFIED |
| Active users (WAU, last seen) | none (`ROADMAP.md:106` wants it) | MISSING |
| Last login | none | MISSING |
| Posts published per month, per author, per category/lang | blog `Post.publishedAt`, `authorId`, `category`, `lang`, `status` | VERIFIED |
| Product-related content (TerraCore, OKroot, Kairo) | blog `Post.tags`, `Post.category` | VERIFIED (tag convention, not a product FK) |
| Comments, likes, saves, follows per post/user | blog `Comment`, `Like`, `Favorite`, `Follow` (+ `createdAt`) | VERIFIED |
| Newsletter campaign sent per post | blog `Post.newsletterSentAt`, `Post.newsletterCampaignId` | VERIFIED |
| Newsletter subscriber count, growth, unsubscribes, opens/clicks | Brevo lists (`BREVO_NEWSLETTER_LIST_ID[_EN]`), campaigns tagged `blog-w` (`src/lib/brevo.ts:187`) | PENDING (only in Brevo, not in DB) |
| Page views, sessions, traffic sources | GA4 / Vercel Web Analytics | PENDING (external; not in DB) |
| Blog to product click-through | GA4 `product_cta_click`; UTM `utm_source=blog` on product sites | VERIFIED emitter, PENDING data |
| Inbound campaign attribution of blog signups | none | MISSING |
| Leads per product (terracore, okroot, luminaw) | `public.leads.product`, `created_at` | VERIFIED |
| Lead qualification (need, stage, company, operation size, region) | `public.leads.need`, `stage`, `company`, `operation_size`, `region` | VERIFIED |
| Lead source page, locale | `public.leads.source`, `locale` | VERIFIED |
| Lead UTM / campaign | none | MISSING |
| Lead pipeline status, contacted date, notes, budget, currency | live `public.leads.status`, `contacted_at`, `notes`, `budget_range`, `currency` | INFERRED (documented, not in committed DDL) |
| Lead to customer conversion link (lead to product org/user) | none | MISSING |
| Mikairo leads / links | `leads_product_check` excludes it; blog `SITE.products` lists only TerraCore and OKroot (`src/lib/site.ts:12-15`) | MISSING |

## 17. Sensitive data that must stay isolated

- `[VERIFIED]` blog `User.email`, `name`, `avatar`, `bio`, `links`: PII. `User.passwordHash`, `failedLoginCount`, `lockedUntil`, `sessionVersion`: credential state, never export.
- `[VERIFIED]` blog `Account.access_token`, `refresh_token`, `id_token`: third-party OAuth credentials stored in plaintext (`schema.prisma:213-218`). Must never leave the blog.
- `[VERIFIED]` blog `VerificationToken.token`, `Invitation.token` (hashes) and `Invitation.email`.
- `[VERIFIED]` blog `RateLimit.key` contains client IPs and emails in keys (`rate-limit.ts:177-184`; `ROADMAP.md:52`).
- `[VERIFIED]` blog `User.suspendedReason` (internal moderation note), `Comment.moderationReason`.
- `[VERIFIED]` Brevo subscriber emails (external).
- `[VERIFIED]` `public.leads`: `email`, `name`, `phone`, `company`, `message` (free text), `user_agent`; `[INFERRED]` live `notes`, `country`, `geo_country`, `budget_range`.
- `[VERIFIED]` Secrets by name only: `NEXTAUTH_SECRET`, `SUPABASE_SERVICE_ROLE_KEY` (both repos), `BREVO_API_KEY`, `ANTHROPIC_API_KEY`, OAuth client secrets.
- `[VERIFIED]` `blog-w:src/lib/site.ts:9-10` commits a contact email and a WhatsApp phone link in code (public business contact, not a secret; noted so it is not copied into Lumina OS docs).

## 18. Risks, vulnerabilities and limitations relevant to integration

| # | Severity | Finding | Reference | Why it matters for integration |
|---|---|---|---|---|
| R1 | High | `public.leads` is one production table written by four sites with the service role key, and the committed DDL is stale vs live (pipeline `status`, `notes`, `wavival`). | `luminaw-page:supabase/leads.sql`, `docs/ROADMAP.md:29-35` | Lumina OS must read leads from the live schema; designing on the repo DDL would miss the sales pipeline. Ownership of the table (and of `status` updates) is unclear. |
| R2 | High | Any Lumina OS reader of `public.leads` or the blog DB would today need the Supabase service role key (bypasses RLS) or a direct DB URL; no read-only role, view or API exists. | `luminaw-page:api/contact.ts:188-209`, `blog-w:prisma/schema.prisma:1-10` | Violates "no shared databases". A scoped read-only path (dedicated role/view or internal endpoint) must be created. |
| R3 | Medium | Newsletter subscribers exist only in Brevo; the blog never stores subscriptions or receives Brevo webhooks. | `blog-w:src/lib/brevo.ts:195-205` | Subscriber KPIs require a Brevo API pull, not a blog API. Unsubscribe state is not mirrored locally. |
| R4 | Medium | `/api/contact` has no rate limiting, origin check or CAPTCHA (only honeypot). | `luminaw-page:api/contact.ts:116-131` | Spam leads would pollute Lumina OS pipeline metrics. |
| R5 | Medium | No inbound attribution: UTMs/referrer not captured on blog signup, newsletter signup or leads; GA4 linker set only on the blog side. | `blog-w:src/app/api/newsletter/route.ts:16-20`, `luminaw-page:src/scripts/contact.ts:84`, `luminaw-page:src/scripts/cookies.ts:27` | Lumina OS cannot attribute leads/customers to the blog or campaigns from first-party data. |
| R6 | Medium | Admin identity is a single env var email, no roles, no audit log of admin actions. | `blog-w:src/lib/auth.ts:20-23` | Any future admin/integration identity cannot be modeled; no audit trail to feed Lumina OS. |
| R7 | Medium | OAuth tokens stored in plaintext in `Account`. | `blog-w:prisma/schema.prisma:213-218` | Any DB-level integration access would expose third-party tokens; argues for an API/view boundary, never table access. |
| R8 | Low | Mikairo is absent from blog products, GA4 cross-domain list and `leads_product_check`. | `blog-w:src/lib/site.ts:12-15`, `src/lib/analytics.ts:11`, `luminaw-page:supabase/leads.sql:50` | Cross-product funnel for Mikairo is not measurable. `[INFERRED]` "Kairo" posts may refer to Mikairo; confirm naming. |
| R9 | Low | No `lastLoginAt`/activity timestamps; Vercel Analytics possibly off. | `blog-w:prisma/schema.prisma:16-63`, `ROADMAP.md:63` | Active-user metrics unavailable without schema change or external analytics. |
| R10 | Low | No lead retention/cleanup despite privacy policy claims; no staging leads DB. | `luminaw-page:docs/ROADMAP.md:19-20`, `api/contact.ts:180-186` | Lumina OS sync must respect future deletion; integration cannot be tested end to end outside production. |
| R11 | Low | CI secrets passed with `secrets: inherit` to mutable `@v4` tags. | `blog-w:docs/SECURITY.md:201-206` | Supply-chain risk if integration secrets are added to these repos' Actions. |

## 19. Reusable vs new work

Reusable:
- `[VERIFIED]` Blog primitives for an internal endpoint: `rejectCrossOrigin`, `rateLimitedResponse`/`rulesFor` limiter, `jsonError`, locked CSP + `no-store` on `/api/*` (`src/lib/api.ts`, `src/lib/rate-limit.ts`, `next.config.ts:27-34`).
- `[VERIFIED]` Clean aggregate sources in Prisma (counts by `createdAt`, `status`, `lang`, `category`; engagement tables with unique constraints).
- `[VERIFIED]` UTM convention already defined (`utm_source=blog`, `utm_medium=referral`, campaign/content naming) in `withUtm()`; GA4 event names.
- `[VERIFIED]` Leads normalization (lowercased email, stable English codes for `need`/`stage`, server-set `product`, `consent_at`) gives a ready-made lead shape across three landings.

New work required:
- A read-only, machine-to-machine surface for the blog (e.g. internal aggregate endpoint with HMAC/API key, or a dedicated read-only Postgres role/views exposing only aggregates). Nothing exists today.
- A scoped read path for `public.leads` (read-only role or view without `message`/`phone` if not needed; or an Edge Function) instead of the service role key; plus reconciling `leads.sql` with the live schema.
- Brevo connector on the Lumina OS side (lists, contacts count, campaign stats by tag `blog-w`).
- GA4/Vercel Analytics connector on the Lumina OS side for page views and product click-through.
- Inbound attribution capture: persist `utm_*`/referrer on blog signups, newsletter signups (as Brevo attributes) and leads; add GA4 linker on luminaw-page; add UTMs on corporate outbound links.
- Optional: `User.lastLoginAt`, admin audit log, Mikairo in product lists and lead product check, rate limiting on `/api/contact`.

What the blog and corporate page can feed into Lumina OS:
- Top-of-funnel KPIs: registered readers, signups/week, verified ratio, newsletter subscribers per language (Brevo), campaigns sent per post.
- Content performance: posts per month, engagement per post/product tag, product-tagged content.
- Funnel attribution: blog to product clicks (GA4 `product_cta_click`, UTM on product sites).
- B2B pipeline: leads per product, need/stage, and (live) status/contacted_at, linkable to product customers by normalized email (`[INFERRED]` join key, needs governance).

## 20. Open questions and access blockers

- `[PENDING]` Live `public.leads` schema and which system owns writes to `status`, `contacted_at`, `notes` (wavival.dev? manual?). Needs Supabase read access to the shared project.
- `[PENDING]` Is the blog DB in the same Supabase project as `public.leads`? Needs Vercel env/project metadata.
- `[PENDING]` Is Vercel Web Analytics enabled for blog production (`NEXT_PUBLIC_VERCEL_ANALYTICS`)? Is GA4 the same property for blog and luminaw.co? Needs Vercel and GA admin access.
- `[PENDING]` Brevo: number of contacts per list, unsubscribe/bounce data, whether lead notifications from landings also create Brevo contacts (code shows they only send transactional email).
- `[PENDING]` Mikairo naming vs "Kairo" posts, and whether Mikairo has a landing writing leads anywhere.
- `[PENDING]` Supabase backup/retention plan (`blog-w:ROADMAP.md:50`).
- Decision needed: should Lumina OS consume aggregates only (recommended for blog PII) or per-lead records (needed for pipeline)?

## Evidence index

blog-w (`origin/main` @ `255ce99`): `package.json`, `prisma/schema.prisma`, `prisma/import-posts.mjs`, `prisma/migrations/*`, `next.config.ts`, `.env.local.example`, `src/middleware.ts`, `src/lib/auth.ts`, `src/lib/session.ts`, `src/lib/api.ts`, `src/lib/rate-limit.ts`, `src/lib/request-ip.ts`, `src/lib/security-headers.ts`, `src/lib/brevo.ts`, `src/lib/newsletter.ts`, `src/lib/analytics.ts`, `src/lib/site.ts`, `src/lib/products.ts`, `src/lib/storage.ts`, `src/lib/translate.ts`, `src/app/layout.tsx`, `src/app/api/**/route.ts`, `src/app/admin/actions.ts`, `src/app/admin/page.tsx`, `src/app/admin/users/page.tsx`, `src/app/products/page.tsx`, `src/components/CookieConsent.tsx`, `src/components/TrackedLink.tsx`, `src/components/Newsletter.tsx`, `src/components/Footer.tsx`, `src/components/Nav.tsx`, `.github/workflows/*.yml`, `docs/API.md`, `docs/DEPLOY.md`, `docs/SECURITY.md`, `ROADMAP.md`.

luminaw-page (`origin/main` @ `fe65b98`): `api/contact.ts`, `supabase/leads.sql`, `vercel.json`, `.env.example`, `package.json`, `astro.config.mjs`, `src/scripts/cookies.ts`, `src/scripts/contact.ts`, `src/layouts/Layout.astro`, `docs/ROADMAP.md`, `.github/workflows/*.yml`.

luminaw-docs (`origin/main` @ `0b1d554`): `context-2026-11-29.md`, `changelog-2026-11-28.md`.
