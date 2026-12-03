# Icons

61 icons in `src/assets/icons/`, all from [Phosphor](https://phosphoricons.com) (MIT, the set
wavival.dev already used) except the `platzi` mark, on a single `currentColor` fill style, so the four products share one
visual language. Regular weight unless the name ends in `-filled`.

Every icon any product uses today maps to one w-ui name below. Color variants (`-white`,
`-blue`) and duplicates across products collapse into one file; color comes from CSS.

## wavival.dev (`public/icons/ui/`, inline SVG)

| Product name                                                               | w-ui         |
| -------------------------------------------------------------------------- | ------------ |
| `arrow-up`                                                                 | `arrow-up`   |
| `blog-w`                                                                   | `blog`       |
| `briefcase-white`                                                          | `briefcase`  |
| `calculator-white`                                                         | `calculator` |
| `calendar-blue`, `calendar-white`                                          | `calendar`   |
| `close-menu`                                                               | `close`      |
| `github`, `instagram`, `linkedin`, `link`, `platzi`, `tiktok`, `translate` | same name    |
| `moon`, `sun`                                                              | same name    |
| `open-menu`                                                                | `menu`       |
| `read-more-white`                                                          | `read-more`  |
| `send-email-white`                                                         | `send-email` |
| `whatsapp`, inline SVG in `WhatsAppButton.astro`                           | `whatsapp`   |

The wave in `Footer.astro` is decorative art, not an icon, and stays in wavival.dev.

## Lúmina W page (`src/components/ui/Icon.astro`, inline SVG)

| Product name                                                                                                                 | w-ui                                   |
| ---------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| `arrow-right`, `plus`, `clock`, `chart`, `eye-off`, `coin`, `shield`, `cpu`, `compass`, `users`, `bell`, `calendar`, `globe` | same name (`shield` is `shield-check`) |
| `external`                                                                                                                   | `external-link`                        |
| `custom`                                                                                                                     | `file-check`                           |
| `saas`                                                                                                                       | `globe`                                |
| `layers`                                                                                                                     | `layers`                               |
| `mail`                                                                                                                       | `mail`                                 |
| `whatsapp`, `linkedin`, `instagram`, `menu`, `close`                                                                         | same name                              |
| `wifi-off`                                                                                                                   | `wifi-off`                             |
| Chevron in `NavBar.astro`                                                                                                    | `chevron-down`                         |

`public/icons/ui/` and `public/icons/isometrics/` are not referenced by any source file; they
are not migrated. `ui/done.svg` and `ui/send-form-white.svg` were kept as `check` and
`send-form` in case they are reused.

## Blog W (`src/components/icons.tsx`, inline SVG)

| Product component                                                                           | w-ui                                                                |
| ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| `IconArrowRight`, `IconArrowLeft`                                                           | `arrow-right`, `arrow-left`                                         |
| `IconCornerArrow`                                                                           | `arrow-corner-down-right`                                           |
| `IconSearch`                                                                                | `search`                                                            |
| `IconBookmark`, `IconBookmarkFill`                                                          | `bookmark`, `bookmark-filled`                                       |
| `IconHeart`, `IconHeartFill`                                                                | `heart`, `heart-filled`                                             |
| `IconShare`, `IconCopy`, `IconHash`, `IconClock`                                            | `share`, `copy`, `hash`, `clock`                                    |
| `IconUser`, `IconUserPlus`, `IconUserCheck`                                                 | `user`, `user-plus`, `user-check`                                   |
| `IconClose`, `IconX`                                                                        | `close`                                                             |
| `IconMessage`                                                                               | `message`                                                           |
| `IconRSS`, `IconList`, `IconGrid`                                                           | `rss`, `list`, `grid`                                               |
| `IconBell`, `IconPen`, `IconMenu`, `IconMail`                                               | `bell`, `pencil`, `menu`, `mail`                                    |
| `IconLinkedin`, `IconInstagram`, `IconWhatsapp`, `IconFacebook`, `IconGithub`, `IconGoogle` | `linkedin`, `instagram`, `whatsapp`, `facebook`, `github`, `google` |
| `IconXLogo`                                                                                 | `x-logo`                                                            |
| Chevron in `Select.tsx`                                                                     | `chevron-down`                                                      |

`CoverArt.tsx` and `scripts/banners/art/` are post illustrations, not icons.

## Lúmina W OS (inline SVG in `layouts/panel.html`, `registration/login.html`)

| Use             | w-ui          |
| --------------- | ------------- |
| Theme toggle    | `moon`, `sun` |
| Language switch | `globe`       |
| Profile link    | `user`        |
| Sign out        | `logout`      |

Django templates use the raw files: `{% static 'w-ui/icons/<name>.svg' %}` after copying
`node_modules/@lumina-w/w-ui/dist/icons/` into `static/w-ui/icons/`, or inline them.

## Adding an icon

Take the Phosphor regular SVG, save it as `src/assets/icons/<semantic-name>.svg` with
`fill="currentColor"`, run `pnpm run tokens:build`, and add its row here.
