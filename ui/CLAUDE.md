# CLAUDE.md: w-ui

`@lumina-w/w-ui`, shared design system of wavival.dev, Lúmina W page, Blog W and Lúmina W OS.
Profile: React design system ([standard](https://github.com/lumina-w/engineering-standards/blob/main/docs/engineering-standard/react-design-system-standard.md)).
`README.md` has the commands and exports; `docs/tokens.md` the token catalog and decisions.

## Rules

- Everything in English. No em dashes anywhere.
- Commits: `<type>(<scope>): <description>`, scope mandatory (`ui`, `deps`, `ci`, `docs`, `config`, `tests`).
- Branch from `main` as `<type>/<short-description>`; commit and push only, never open PRs.
- Tokens: edit `src/tokens/tokens.json`, run `pnpm run tokens:build`. Never hand-edit
  `src/styles/tokens.css` or `src/icons/icon-data.ts`.
- Components read only semantic `--w-color-*` tokens, never `--w-palette-*` or hex values.
- Breakpoints are literal in `src/styles/theme.css` (media queries cannot read variables);
  change them together with `tokens.json`.
- Icons keep their exact Phosphor name, `logo-<brand>` for third-party marks; rules in
  `docs/icons.md`.
- Buttons: every tier carries an icon (`icon` prop, typed as required) except `tertiary`,
  which is blue text only. Labels in stories and state props (`loadingLabel`, `pressedLabel`)
  name the state on display ("Sending", "Saved"), not the action.
- Brand files stay out of the JS bundle (Vite library mode would inline them as base64);
  they ship as files under `dist/brands/`.
- Atomic layers: `atoms` -> `molecules` -> `organisms` -> `templates`; no business logic,
  routers, i18n or browser globals during render.
- Before a push, run the full chain from `README.md` (Develop) and list results in the test plan.
