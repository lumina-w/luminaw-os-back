# CLAUDE.md: w-ui

`@lumina-w/w-ui`, shared design system of wavival.dev, Lúmina W page, Blog W and Lúmina W OS.
Profile: React design system ([standard](https://github.com/lumina-w/engineering-standards/blob/main/docs/engineering-standard/react-design-system-standard.md)).
`README.md` has the commands and exports; `docs/tokens.md` the token catalog and decisions;
`docs/components.md` when to use each component; `docs/roadmap.md` everything still pending.
Stories render every atom on a light and a dark surface (`data-surface`); keep that for new ones.

## Rules

- In consuming products, compose with w-ui components; do not create product-specific components
  with custom styles. If a pattern is missing, add it as a reusable w-ui component using shared
  tokens and styles.
- Everything in English. No em dashes anywhere.
- Commits: `<type>(<scope>): <description>`, scope mandatory (`ui`, `deps`, `ci`, `docs`, `config`, `tests`).
- Branch from `main` as `<type>/<short-description>`, push it and open a PR against `main`
  with a Conventional Commits title (`!` when it breaks the API). Merging the PR publishes a
  release from the commit messages, so each commit names its change precisely.
- Tokens: edit `src/tokens/tokens.json`, run `pnpm run tokens:build`. Never hand-edit
  `src/styles/tokens.css`, `src/styles/typography.css` or `src/icons/icon-data.ts`.
- Components read only semantic `--w-color-*` tokens, never `--w-palette-*` or hex values.
- Breakpoints are literal in `src/styles/theme.css` (media queries cannot read variables);
  change them together with `tokens.json`.
- Icons keep their exact Phosphor name, `logo-<brand>` for third-party marks; rules in
  `docs/icons.md`.
- Buttons: every tier carries an icon, always before the label (`icon` prop, typed as
  required), except `tertiary`, which never has one, including while loading: animate its
  underline from left to right instead. Usage per atom in `docs/components.md`. Labels in stories and state props (`loadingLabel`, `pressedLabel`)
  name the state on display ("Sending", "Saved"), not the action.
- Button labels start with their verb: the infinitive in Spanish ("Guardar", "Restablecer"), the
  imperative in English ("Save", "Reset"), never another form. Rule in `docs/components.md`.
- Disabled controls and disabled options require a meaningful `disabledReason`. Show the reason
  in a tooltip.
- Selects, checkboxes, radios and menus are always styled by w-ui (never browser defaults)
  and fade and slide when they open and close. Selected or important elements use the brand
  blue (action color).
- Brand files stay out of the JS bundle (Vite library mode would inline them as base64);
  they ship as files under `dist/brands/`.
- Atomic layers: `atoms` -> `molecules` -> `organisms` -> `templates`; no business logic,
  routers, i18n or browser globals during render. An atom is one element (a button with its
  icon still counts); a molecule joins atoms into one small unit (logo lockup, figure with
  caption, stat); a section that arranges molecules (navbar, footer, hero) is an organism.
- Before a push, run the full chain from `README.md` (Develop) and list results in the test plan.
