# Roadmap

Everything w-ui still has to cover, from the inventory of wavival.dev, Lúmina W page, Blog W and
Lúmina W OS (front and Django templates). wavival.dev and Lúmina W page go first. Done items
leave this file and get their section in [components.md](/docs/components.md).

## Contents

<!-- toc -->

- [Molecules](#molecules)
- [Organisms](#organisms)
- [Foundations](#foundations)
- [Adoption](#adoption)

<!-- tocstop -->

## Molecules

The molecules listed in [components.md](/docs/components.md) are implemented. Interaction and
accessibility verification and review against the products that will use them are still in progress.

## Organisms

Next implementation stage:

| Organism                      | Seen in                                                                              |
| ----------------------------- | ------------------------------------------------------------------------------------ |
| App shell and sidebar         | OS `AppShell`, `sidebar`, `layouts/panel.html`                                       |
| Footer                        | Every product                                                                        |
| Hero                          | wavival.dev `Hero`; Lúmina W page `Hero`                                             |
| Contact band and forms        | wavival.dev `ContactBand`, `QuoteForm`; Lúmina W page `Contact`; Blog W `Newsletter` |
| Services and pricing          | wavival.dev `ServicesCatalog`, `ServicesDetail`; Lúmina W page `ProductsPage`        |
| Case study and its index      | wavival.dev `CaseStudy`, `CaseSection`, `CaseToc`, `TechnicalDetail`                 |
| Project listings              | wavival.dev `FeaturedProjects`, `ProjectsIndex`, `ProjectCard`, `ProjectRow`         |
| FAQ section                   | Lúmina W page `FAQ`                                                                  |
| Landing sections              | Lúmina W page `Problem`, `Agitation`, `Solution`, `Process`, `WhyUs`, `Manifesto`    |
| Post feeds                    | Blog W `HomeFeed`, `CategoryFeed`                                                    |
| Post editor and account forms | Blog W `PostEditor`, `AccountForms`, `AdminForms`                                    |
| Record list, agenda, guide    | OS `record-list`, `follow-up-agenda`, `process-guide`                                |
| Not found and legal pages     | wavival.dev `NotFound`, `LegalSection`; Blog W `LegalPage`                           |

## Foundations

- Approve the v0.1 tokens with the owner before the products adopt them.
- Icons the pending pieces need (for example a "more" glyph for row menus), named after
  Phosphor as in [icons.md](/docs/icons.md).

## Adoption

- Release from CI to the public npm registry. `0.1.0` was published by hand on 2026-12-08
  and the npm trusted publisher (`release.yml`) is configured, but the first OIDC release
  still has to run. Pending:
  - CI cannot build the test image: `shared-ci-design-system.yml` (engineering-standards
    v1.14.1) passes no build arguments, so the `Dockerfile` gets an empty `NODE_VERSION`.
    It needs a build-arguments input (or `NODE_VERSION` from `node-version-file`) in
    engineering-standards and a release w-ui pins to.
  - The next release is cut from the `v3.9.0` tag, so npm goes from `0.1.0` to 3.x.
    Deprecate `0.1.0` once the first 3.x is out. `0.0.0-stage` is npm's staged publishing
    placeholder and stays in the version list.
  - `LICENSE` grants no right of use, which contradicts a public package. The owner
    decides whether to add a usage grant for consumers.
  - Repository visibility: if this repository goes private, the README and `repository`
    links break on npmjs.com, npm stops generating provenance, and Actions on private
    repositories is blocked by billing, so `release.yml` would stop releasing.
  - `review / Claude Code Review` fails on pull requests the `lumina-w-automerge` bot
    triggers; the bot is not in `allowed_bots`.
- Switch every consumer from GitHub Packages (`@lumina-w:registry=https://npm.pkg.github.com`
  and its token) to the public npm registry: wavival.dev, Lúmina W page, Blog W, Lúmina W
  OS front.
- Move each product onto w-ui, replacing its local components, in this order: wavival.dev,
  Lúmina W page, Blog W, Lúmina W OS front.
- Replace each product loader with `PageLoader` (see the table in components.md).
- Lúmina W OS Django templates (`os_ui/templates`): mirror the atoms and molecules with the
  w-ui classes and `styles.css`, so server pages and the React front look the same.
