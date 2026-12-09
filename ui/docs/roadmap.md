# Roadmap

Everything w-ui still has to cover, from the inventory of wavival.dev, Lúmina W page, Blog W and
Lúmina W OS (front and Django templates). wavival.dev and Lúmina W page go first. Done items
leave this file and get their section in [components.md](/docs/components.md).

## Contents

<!-- toc -->

- [Molecules](#molecules)
- [Templates and sections](#templates-and-sections)
  - [Phase 1: app screens](#phase-1-app-screens)
  - [Phase 2: data](#phase-2-data)
  - [Phase 3: workflow and charts](#phase-3-workflow-and-charts)
  - [Phase 4: publishing](#phase-4-publishing)
  - [Phase 5: marketing sites](#phase-5-marketing-sites)
- [Foundations](#foundations)
- [Adoption](#adoption)

<!-- tocstop -->

## Molecules

The molecules listed in [components.md](/docs/components.md) are implemented. Interaction and
accessibility verification and review against the products that will use them are still in progress.

## Templates and sections

From a full review of Blog W, Lúmina W OS front and the Wavival OS plan (2026-12-09), plus the
earlier inventory of wavival.dev and Lúmina W page. Every piece takes its copy through props,
reads only semantic tokens, renders on light and dark surfaces and works from 320px up. Each
phase ships as its own release.

### Phase 1: app screens

The frame every back-office screen sits in. Needed first by Wavival OS and already written
locally, four times or more, in Lúmina W OS.

| Piece            | Kind     | Seen in                                                             |
| ---------------- | -------- | ------------------------------------------------------------------- |
| `AppShell`       | Template | OS `AppShell` (Sidebar, Navbar, breadcrumbs, main container)        |
| `ModulePage`     | Template | OS `ModulePage`: tabs bound to the URL, pending panel, help link    |
| `ResponsiveTabs` | Molecule | OS `ResponsiveTabs`: tabs from `md`, a select below                 |
| `SectionCard`    | Molecule | OS: `Card` + heading + badge, 45 copies in 18 files                 |
| `DataState`      | Molecule | OS: loading, error and empty switch, 34 copies; Blog W `.empty`     |
| Filter toolbar   | Organism | OS product, project and status pickers; Blog W sort and view toggle |

### Phase 2: data

| Piece                    | Kind     | Seen in                                                                                                                                                                   |
| ------------------------ | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `DataTable`              | Organism | Wavival OS prospects, creators, transactions; OS audit log; Blog W admin users; Blog W markdown tables. Sort, row actions, selection, pagination, stacked rows below `sm` |
| `RecordList`             | Organism | OS `RecordCards` (59 uses); Blog W `.panel` + `.item` lists                                                                                                               |
| `StatGrid` and dashboard | Template | OS Dashboard, Executive, Finance, Marketing, Sales and CS overviews                                                                                                       |
| List and detail page     | Template | OS products, services, clients, leads, people, handbook                                                                                                                   |
| `DetailDialog`           | Organism | OS task, run, incident and sync detail                                                                                                                                    |
| `SchemaForm`             | Organism | OS `RecordForm` from field specs                                                                                                                                          |
| `ActionBar`              | Molecule | OS `Moves` (27 uses, plus copies in Finance and Sales cycle), `AgentButton`                                                                                               |
| `MoneyInput`, `Money`    | Molecule | Wavival OS USD and COP with the rate of the day; OS finance                                                                                                               |
| `TagInput` with a limit  | Molecule | Wavival OS subniches (three at most)                                                                                                                                      |

### Phase 3: workflow and charts

| Piece                 | Kind     | Seen in                                                                                                                        |
| --------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `StageBoard` (kanban) | Organism | OS commercial pipeline and sprint board; Wavival OS CRM stages and launches                                                    |
| `Timeline`            | Organism | OS incidents, audit, activity, run history; Wavival OS follow-ups                                                              |
| `Conversation`        | Organism | OS office chat, ticket conversation, knowledge questions                                                                       |
| `ApprovalItem`        | Molecule | OS approvals, editorial queue, expenses, proposals, deploys                                                                    |
| `NotificationList`    | Organism | OS notifications; Blog W `.notif`                                                                                              |
| Charts                | Organism | OS cash flow, trends, retention cohorts, velocity; Wavival OS money. Line, bar, sparkline and cohort grid, colours from tokens |

### Phase 4: publishing

| Piece                                       | Kind     | Seen in                                              |
| ------------------------------------------- | -------- | ---------------------------------------------------- |
| Article page                                | Template | Blog W `posts/[slug]`                                |
| Listing page (home, category, search)       | Template | Blog W `HomeFeed`, `CategoryFeed`, `search`          |
| Author profile page                         | Template | Blog W `profile/[username]`                          |
| Legal page                                  | Template | Blog W `LegalPage`; wavival.dev `LegalSection`       |
| `PageHero` (meta, count and stats variants) | Organism | Blog W `.section-hero`, `.home-hero`, `.author-hero` |
| `FeaturedPost`, `ArticleHeader`             | Organism | Blog W home and article                              |
| `TableOfContents`, `ReadingProgress`        | Organism | Blog W article; wavival.dev `CaseToc`                |
| `AuthorCard`, share actions, related posts  | Organism | Blog W article                                       |
| `Comments`                                  | Organism | Blog W nested threads                                |
| `Prose`                                     | Organism | Blog W `MarkdownBody` (typography and tables)        |
| `MarkdownEditor`                            | Organism | Blog W `PostEditor`                                  |
| `Newsletter`, contact band                  | Organism | Blog W `Newsletter`; wavival.dev, Lúmina W page      |
| `CookieConsent`                             | Organism | Blog W                                               |
| Invitation acceptance                       | Organism | Blog W `auth/invite`; OS `/invite/:token`            |

### Phase 5: marketing sites

| Piece                    | Seen in                                                                           |
| ------------------------ | --------------------------------------------------------------------------------- |
| Hero                     | wavival.dev `Hero`; Lúmina W page `Hero`                                          |
| Services and pricing     | wavival.dev `ServicesCatalog`, `ServicesDetail`; Lúmina W page `ProductsPage`     |
| Product feature          | Blog W `products`                                                                 |
| Case study and its index | wavival.dev `CaseStudy`, `CaseSection`, `TechnicalDetail`                         |
| Project listings         | wavival.dev `FeaturedProjects`, `ProjectsIndex`                                   |
| FAQ section              | Lúmina W page `FAQ`                                                               |
| Landing sections         | Lúmina W page `Problem`, `Agitation`, `Solution`, `Process`, `WhyUs`, `Manifesto` |
| Agenda and guide         | OS `follow-up-agenda`, `process-guide`                                            |

Stays in each product: Blog W `CoverArt` (its generative covers), the OS 3D office and the OS
attention inbox, which compose w-ui pieces around product data.

## Foundations

- Icons the pending pieces need (for example a "more" glyph for row menus), named after
  Phosphor as in [icons.md](/docs/icons.md).

## Adoption

- Public npm registry. `3.9.1`, the first release from CI with npm trusted publishing
  (OIDC), went out on 2026-12-08. Pending:
  - Repository visibility: if this repository goes private, the README and `repository`
    links break on npmjs.com, npm stops generating provenance, and Actions on private
    repositories is blocked by billing, so `release.yml` would stop releasing.
- Switch every consumer from GitHub Packages (`@lumina-w:registry=https://npm.pkg.github.com`
  and its token) to the public npm registry: wavival.dev, Lúmina W page, Blog W, Lúmina W
  OS front.
- Move each product onto w-ui, replacing its local components, in this order: wavival.dev,
  Lúmina W page, Blog W, Lúmina W OS front.
- Blog W does not depend on w-ui yet: about 30 local components repeat w-ui ones (navbar,
  footer, cards, rows, pagination, dialogs, select, toast, search, upload, icons, auth forms).
- Lúmina W OS front: remove the local `.mfa-code-form__row` style, the fixed `28rem` and `36rem`
  heights and the chat bubble drawn from raw tokens; merge the `Moves` copy in Finance.
- Replace each product loader with `PageLoader` (see the table in components.md).
- Publish the Storybook at `ui.luminaw.co`. `rules/repo-metadata.json` in
  engineering-standards already names it as this repository's website and repo-sync lists it
  as missing in its drift issue. Pending: a Vercel project serving `storybook-static`, and the
  DNS record in Cloudflare (the owner).
- Lúmina W OS Django templates (`os_ui/templates`): mirror the atoms and molecules with the
  w-ui classes and `styles.css`, so server pages and the React front look the same.
