# Icons

124 icons in `src/assets/icons/`, all from [Phosphor](https://phosphoricons.com) (MIT, the set
wavival.dev already used) except the `logo-platzi` mark. Standalone icons use the primary brand
blue in every theme; icons inside buttons inherit the button's color.

## Contents

<!-- toc -->

- [Naming](#naming)
- [Catalog](#catalog)
- [Migration from each product](#migration-from-each-product)
  - [wavival.dev (`public/icons/ui/`, inline SVG)](#wavivaldev-publiciconsui-inline-svg)
  - [Lúmina W page (`src/components/ui/Icon.astro`, inline SVG)](#lúmina-w-page-srccomponentsuiiconastro-inline-svg)
  - [Blog W (`src/components/icons.tsx`, inline SVG)](#blog-w-srccomponentsiconstsx-inline-svg)
  - [Lúmina W OS (inline SVG in `layouts/panel.html`, `registration/login.html`)](#lúmina-w-os-inline-svg-in-layoutspanelhtml-registrationloginhtml)
- [Adding an icon](#adding-an-icon)

<!-- tocstop -->

## Naming

1. English, lowercase, kebab-case, singular.
2. The name describes the glyph, never its use on a page: the icon that draws a mailbox is
   `mailbox`, not `send-email`. Usage notes go in the catalog below.
3. Shape: `<object>[-<detail>][-<variant>]`. A detail is a direction or an attached symbol
   (`arrow-up`, `user-plus`). Variants are a closed list: `-fill` (solid version) and `-slash`
   (negated or disabled).
4. Third-party marks: `logo-<brand>` (`logo-instagram`, `logo-x`).
5. Never a color, size or product in the name (no `-white`, `-blue`, `blog-w`).
6. Every glyph keeps its exact Phosphor name, so a new icon is named by looking it up on
   phosphoricons.com. Only `logo-` replaces Phosphor's `-logo` suffix.

## Catalog

| Icon                                                                                                                                      | Typical use                                               |
| ----------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| `arrow-up`, `arrow-down`, `arrow-left`, `arrow-right`                                                                                     | Back to top, trend, previous, next, CTA                   |
| `arrow-bend-down-right`                                                                                                                   | Reply in a thread                                         |
| `arrow-square-out`                                                                                                                        | Link that opens another site                              |
| `caret-down`                                                                                                                              | Dropdown and select trigger                               |
| `caret-left`, `caret-right`                                                                                                               | Previous and next month in `DateInput`                    |
| `x`                                                                                                                                       | Close a dialog, menu or chip                              |
| `list`                                                                                                                                    | Open the navigation menu                                  |
| `list-bullets`, `squares-four`                                                                                                            | List and grid view toggles                                |
| `magnifying-glass`                                                                                                                        | Search                                                    |
| `plus`, `check`                                                                                                                           | Add, done                                                 |
| `copy`, `share-network`, `link`                                                                                                           | Copy, share, permalink                                    |
| `pencil-simple`                                                                                                                           | Write or edit                                             |
| `upload-simple`                                                                                                                           | Upload a file or photo                                    |
| `trash`                                                                                                                                   | Delete (with `tone="danger"`)                             |
| `sign-out`                                                                                                                                | Sign out                                                  |
| `gear`                                                                                                                                    | Settings                                                  |
| `house`                                                                                                                                   | Home entry of an app sidebar                              |
| `translate`, `globe`                                                                                                                      | Language switch, web or SaaS                              |
| `moon`, `sun`                                                                                                                             | Theme toggle                                              |
| `bell`                                                                                                                                    | Notifications                                             |
| `envelope`, `mailbox`, `paper-plane-tilt`                                                                                                 | Email address, send email, submit a form                  |
| `chat-circle`                                                                                                                             | Comments, messages                                        |
| `user`, `users`, `user-plus`, `user-check`                                                                                                | Profile, team, follow, following                          |
| `bookmark-simple`, `bookmark-simple-fill`                                                                                                 | Save, saved                                               |
| `heart`, `heart-fill`                                                                                                                     | Like, liked                                               |
| `article`, `text-align-left`, `file-text`                                                                                                 | Blog, read more, document or custom work                  |
| `rss`, `hash`                                                                                                                             | Feed, tag                                                 |
| `calendar-blank`, `clock`                                                                                                                 | Date or booking, duration or reading time                 |
| `briefcase`, `calculator`                                                                                                                 | Services, quote                                           |
| `chart-line-up`, `coin`                                                                                                                   | Growth, pricing                                           |
| `shield-check`, `cpu`, `stack`, `compass`                                                                                                 | Security, technology, layers, strategy                    |
| `eye`, `eye-slash`, `wifi-slash`                                                                                                          | Shown, hidden, offline                                    |
| `arrows-clockwise`                                                                                                                        | Sync now, refresh                                         |
| `cloud-check`, `cloud-arrow-up`, `cloud-slash`, `cloud-warning`                                                                           | Synced, pending upload, offline, sync failed              |
| `dots-three`, `dots-three-vertical`, `caret-up`, `caret-up-down`, `minus`                                                                 | Row menu, more actions, sort, collapse                    |
| `funnel`, `sliders-horizontal`, `columns`, `table`, `list-checks`, `kanban`                                                               | Filters, settings, column picker, table, checklist, board |
| `info`, `check-circle`, `warning`, `warning-circle`, `x-circle`                                                                           | Info, success, warning, error, failed state               |
| `chart-bar`, `currency-dollar`, `target`, `rocket`, `lightning`, `sparkle`, `star`                                                        | Charts, money, goals, launch, speed, AI, rating           |
| `text-h-two`, `text-h-three`, `text-b`, `text-italic`, `list-numbers`, `code`                                                             | Markdown editor toolbar                                   |
| `arrow-bend-up-left`                                                                                                                      | Reply to a comment                                        |
| `newspaper`, `book-open`, `megaphone`                                                                                                     | Blog, guides, announcements                               |
| `handshake`, `lightbulb`, `puzzle-piece`, `question`, `flag`, `path`                                                                      | Partnership, idea, integration, FAQ, milestone, process   |
| `paperclip`, `quotes`, `image`, `tag`, `download-simple`, `export`, `play`                                                                | Attachment, quote, image, label, download, export, play   |
| `arrow-counter-clockwise`, `lock`, `phone`, `map-pin`                                                                                     | Undo, locked, call, place                                 |
| `logo-facebook`, `logo-github`, `logo-google`, `logo-instagram`, `logo-linkedin`, `logo-platzi`, `logo-tiktok`, `logo-whatsapp`, `logo-x` | Third-party marks                                         |

## Migration from each product

Color variants (`-white`, `-blue`) and duplicates across products collapse into one file;
color comes from CSS.

### wavival.dev (`public/icons/ui/`, inline SVG)

| Product name                                                                          | w-ui                                                                           |
| ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| `arrow-up`, `briefcase-white`, `calculator-white`, `moon`, `sun`, `translate`, `link` | `arrow-up`, `briefcase`, `calculator`, `moon`, `sun`, `translate`, `link`      |
| `blog-w`                                                                              | `article`                                                                      |
| `calendar-blue`, `calendar-white`                                                     | `calendar-blank`                                                               |
| `close-menu`, `open-menu`                                                             | `x`, `list`                                                                    |
| `read-more-white`                                                                     | `text-align-left`                                                              |
| `send-email-white`                                                                    | `mailbox`                                                                      |
| `github`, `instagram`, `linkedin`, `platzi`, `tiktok`                                 | `logo-github`, `logo-instagram`, `logo-linkedin`, `logo-platzi`, `logo-tiktok` |
| `whatsapp`, inline SVG in `WhatsAppButton.astro`                                      | `logo-whatsapp`                                                                |

The wave in `Footer.astro` is decorative art, not an icon, and stays in wavival.dev.

### Lúmina W page (`src/components/ui/Icon.astro`, inline SVG)

| Product name                                                                       | w-ui                                               |
| ---------------------------------------------------------------------------------- | -------------------------------------------------- |
| `arrow-right`, `plus`, `clock`, `coin`, `cpu`, `compass`, `users`, `bell`, `globe` | same name                                          |
| `calendar`                                                                         | `calendar-blank`                                   |
| `chart`                                                                            | `chart-line-up`                                    |
| `eye-off`, `wifi-off`                                                              | `eye-slash`, `wifi-slash`                          |
| `external`                                                                         | `arrow-square-out`                                 |
| `custom`                                                                           | `file-text`                                        |
| `saas`                                                                             | `globe`                                            |
| `shield`                                                                           | `shield-check`                                     |
| `layers`                                                                           | `stack`                                            |
| `mail`                                                                             | `envelope`                                         |
| `menu`, `close`                                                                    | `list`, `x`                                        |
| `whatsapp`, `linkedin`, `instagram`                                                | `logo-whatsapp`, `logo-linkedin`, `logo-instagram` |
| Chevron in `NavBar.astro`                                                          | `caret-down`                                       |

`public/icons/ui/` and `public/icons/isometrics/` are not referenced by any source file; they
are not migrated. `ui/done.svg` and `ui/send-form-white.svg` were kept as `check` and
`paper-plane-tilt` in case they are reused.

### Blog W (`src/components/icons.tsx`, inline SVG)

| Product component                                                                                        | w-ui                                                                                                        |
| -------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `IconArrowRight`, `IconArrowLeft`                                                                        | `arrow-right`, `arrow-left`                                                                                 |
| `IconCornerArrow`                                                                                        | `arrow-bend-down-right`                                                                                     |
| `IconSearch`                                                                                             | `magnifying-glass`                                                                                          |
| `IconBookmark`, `IconBookmarkFill`                                                                       | `bookmark-simple`, `bookmark-simple-fill`                                                                   |
| `IconHeart`, `IconHeartFill`                                                                             | `heart`, `heart-fill`                                                                                       |
| `IconShare`, `IconCopy`, `IconHash`, `IconClock`                                                         | `share-network`, `copy`, `hash`, `clock`                                                                    |
| `IconUser`, `IconUserPlus`, `IconUserCheck`                                                              | `user`, `user-plus`, `user-check`                                                                           |
| `IconClose`, `IconX`                                                                                     | `x`                                                                                                         |
| `IconMessage`                                                                                            | `chat-circle`                                                                                               |
| `IconRSS`, `IconList`, `IconGrid`                                                                        | `rss`, `list-bullets`, `squares-four`                                                                       |
| `IconBell`, `IconPen`, `IconMenu`, `IconMail`                                                            | `bell`, `pencil-simple`, `list`, `envelope`                                                                 |
| `IconLinkedin`, `IconInstagram`, `IconWhatsapp`, `IconFacebook`, `IconGithub`, `IconGoogle`, `IconXLogo` | `logo-linkedin`, `logo-instagram`, `logo-whatsapp`, `logo-facebook`, `logo-github`, `logo-google`, `logo-x` |
| Chevron in `Select.tsx`                                                                                  | `caret-down`                                                                                                |

`CoverArt.tsx` and `scripts/banners/art/` are post illustrations, not icons.

### Lúmina W OS (inline SVG in `layouts/panel.html`, `registration/login.html`)

| Use             | w-ui          |
| --------------- | ------------- |
| Theme toggle    | `moon`, `sun` |
| Language switch | `globe`       |
| Profile link    | `user`        |
| Sign out        | `sign-out`    |

Django templates use the raw files: `{% static 'w-ui/icons/<name>.svg' %}` after copying
`node_modules/@lumina-w/w-ui/dist/icons/` into `static/w-ui/icons/`, or inline them.

## Adding an icon

Take the Phosphor regular (or fill) SVG, save it as `src/assets/icons/<phosphor-name>.svg` with
`fill="currentColor"`, run `pnpm run tokens:build`, and add it to the catalog above.
