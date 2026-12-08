# Roadmap

Open work in `luminaw-os-front`, as of 2026-12-07. Each item says what is missing and who it waits on. Backend work lives in the same path of `luminaw-os-back` (`docs/roadmap.md`). Remove an item when it closes; the history stays in git and the pull requests.

## Promotion to production

- [ ] #157 (`dev -> stg`), then the `stg -> main` pull request. Waits on: CI and the owner, who merges `stg -> main` by hand.

## Waiting on the owner's review

- [ ] Code owner approval (they touch workflows): #155 (engineering-standards v1.12.0 baseline) and #158 (path standard).
- [ ] Major dependency updates Renovate does not merge by itself: jsdom 31 (#159), `@vitejs/plugin-react` 6 (#151), `@testing-library/jest-dom` 8 (#142), `@lumina-w/dev-standards` v1 and v0.36 (#147, #146), pnpm 12.26 (#132), and GitHub Actions majors that also need code owner approval: checkout 7 (#133), build-push 7 (#136), login 4 (#137), setup-buildx 4 (#141).

## Offline

- [ ] #104: about 35 screens do not refresh after a sync, and records created offline ignore list filters. Labelled for the dev agent.
- [ ] Real device test: install the app, work offline, reconnect and check the sync against the deployed backend. Waits on: a deploy and the owner.
- [ ] Toasts above dialogs, menus and tooltips: w-ui #59. When it is released, upgrade `@lumina-w/w-ui`. Waits on: w-ui CI.

## API errors

- [ ] #160: show the `detail` of every API error and react to `code` (`locked_out` with `Retry-After`, `too_large`, `server_error`), now that the backend answers every error as `{detail, code}` (luminaw-os-back #220). Waits on: Claude or the dev agent.

## UI rules

- [ ] Date picker: replace the 6 `<Input type="date">` (ProfileEditDialog, Leads, Marketing, Opportunities, Tasks) with the w-ui `DateInput` (already in w-ui 3.9.0, which this app uses). Waits on: Claude.
- [ ] Auth card width as a w-ui layout token instead of `calc(--w-layout-panel-narrow * 1.5)`. Waits on: Claude, in w-ui first.
- [ ] Rules sweep across the app, never touching `LoginPage.tsx` or `PasswordRecovery.tsx`: a placeholder in every input (about 177 `Field`s in 46 files, example text in English and Spanish), infinitive verbs on Spanish buttons (imperative in English), fields in two columns except on mobile, request results only as toasts (remove the error or success `Notice`s in dialogs and forms), passwords with `PasswordInput`. Waits on: the owner says when.

## Virtual office and agents

- [ ] Show the reporting hierarchy (`reports_to`, already in `/api/v1/office/floor/` and `/api/v1/agents/`) in the virtual office and in AI agents. Waits on: Claude.

## WhatsApp

- [ ] Conversations screen (today only the API `/api/v1/whatsapp/conversations/`). Waits on: Claude.

## Notifications

- [ ] Bell in the navbar and the browser notification permission, once the backend notifications exist (luminaw-os-back `docs/roadmap.md`). Waits on: Claude.
