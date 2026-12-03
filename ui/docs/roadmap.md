# Roadmap

Everything w-ui still has to cover, from the inventory of wavival.dev, Lúmina W page, Blog W and
Lúmina W OS (front and Django templates). wavival.dev and Lúmina W page go first. Done items
leave this file and get their section in [components.md](components.md).

## Molecules

| Molecule                      | Seen in                                                                    |
| ----------------------------- | -------------------------------------------------------------------------- |
| Search field                  | Blog W `SearchBar`, `NavSearch`; OS `search-filter`                        |
| Disclosure and accordion      | wavival.dev `Disclosure`, `PartDisclosure`; Lúmina W page `FAQ`            |
| Dialog and confirm dialog     | Blog W `ConfirmDialog` (replaces `window.confirm`)                         |
| Pagination                    | Blog W `Pagination`                                                        |
| Card                          | Blog W `PostCard`; OS `Card`, `summary-card`; wavival.dev `RepoCard`       |
| Row                           | Blog W `PostRow`; OS `resource-row`; wavival.dev `DefRow`, `ServiceRow`    |
| Section header and page intro | wavival.dev `SectionHeader`, `PageIntro`; OS `page-header`                 |
| Byline                        | Blog W `Byline` (avatar, author, meta)                                     |
| Social links                  | wavival.dev `SocialLinks`; footers of every product                        |
| Chip list and filter bar      | wavival.dev `ChipList`, `ProjectFilters`; OS `search-filter`               |
| Floating actions              | wavival.dev `FloatingActions`, `BackToTop`, WhatsApp button stack          |
| File and image upload         | Blog W `ImageUpload`                                                       |
| Cookie consent                | Lúmina W page `CookiesBanner`; Blog W `CookieConsent`, `CookiePreferences` |
| Empty state                   | OS lists and Blog W feeds with no results                                  |
| Marquee                       | Lúmina W page `Marquee`                                                    |
| Bento grid                    | wavival.dev `Bento`                                                        |
| Project brief and actions     | wavival.dev `ProjectBrief`, `ProjectActions`                               |

## Organisms

| Organism                      | Seen in                                                                              |
| ----------------------------- | ------------------------------------------------------------------------------------ |
| Navbar                        | wavival.dev `NavBar`; Lúmina W page `NavBar`; Blog W `Nav`                           |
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
  Phosphor as in [icons.md](icons.md).

## Adoption

- Publish `@lumina-w/w-ui` to GitHub Packages with a version and release notes.
- Move each product onto w-ui, replacing its local components, in this order: wavival.dev,
  Lúmina W page, Blog W, Lúmina W OS front.
- Replace each product loader with `PageLoader` (see the table in components.md).
- Lúmina W OS Django templates (`os_ui/templates`): mirror the atoms and molecules with the
  w-ui classes and `styles.css`, so server pages and the React front look the same.
