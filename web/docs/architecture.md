# Architecture: luminaw-os-front

The single-page app people use to operate Lúmina W. It runs in the browser,
talks only to the `/api/v1/` API of `lumina-w/luminaw-os-back` on the same
origin, and works offline: reads are kept on the device and writes queue until
the connection returns.

## Contents

<!-- toc -->
- [Components](#components)
- [Data flow](#data-flow)
- [External services](#external-services)
- [Data and storage](#data-and-storage)
- [Security](#security)
- [Decisions](#decisions)
<!-- tocstop -->

## Components

Each folder under `src/` owns one concern; `CLAUDE.md` describes each screen.

| Component | Folder | Responsibility |
|---|---|---|
| API client | `src/lib/api.ts` | Typed `fetch` wrapper, CSRF token, `ApiError` |
| Offline layer | `src/lib/offline.ts`, `src/lib/outbox.ts` | Device copy of reads, write queue and its sync |
| Contexts | `src/contexts/` | Session, theme, language and toasts |
| Navigation | `src/navigation.tsx` | Module map that generates the routes and the sidebar |
| Layout | `src/components/layout/` | App shell, module tabs, sync and connection notices |
| Screens | `src/pages/`, `src/components/` | Each module's pages, built from `@lumina-w/w-ui` |
| Translations | `src/i18n/` | English and Spanish copy |

## Data flow

A screen reads through `useFetch`, which calls `apiRequest`; writes go through
the same function.

```mermaid
flowchart LR
  screen[Screen] --> api[apiRequest]
  api -->|online| server[luminaw-os-back /api/v1/]
  api -->|offline read| cache[(Cache Storage)]
  api -->|offline write| outbox[(IndexedDB outbox)]
  outbox -->|syncOutbox| server
```

1. Online, a successful GET is answered by the server and saved in Cache
   Storage, except routes that must never be stored on the device.
2. Offline, a GET is answered from that cache, with any waiting writes shown on
   top of it.
3. Offline, a write is kept in the outbox and answered as the server would;
   routes that carry a secret fail at once instead.
4. When the connection returns, `syncOutbox` sends the queued writes in order
   and every screen reads again.

## External services

The app calls nothing but its own API.

| Service | Used for | Configured by |
|---|---|---|
| `luminaw-os-back` | Every read and write, under `/api/v1/` | Same origin in production; `VITE_API_TARGET` for the Vite proxy in local development |
| GitHub Packages | Installing `@lumina-w/w-ui` at build time | `NPM_TOKEN` build secret |

## Data and storage

The app has no database; what it keeps lives in the browser.

| Store | Holds | Lifetime |
|---|---|---|
| Cache Storage | Successful GET answers, one cache per signed-in user | Until sign-out |
| IndexedDB | Writes waiting to sync, one record per user | Until synced, refused or the person signs out |
| Service worker precache | The app shell and, after first use, the 3D office | Until a new version replaces it |

## Security

Authentication and authorization belong to the API; the app only reflects them.

- The session cookie is HttpOnly. The CSRF token is fetched from
  `/api/v1/auth/csrf/`, kept in memory and sent as `X-CSRFToken`.
- No token is stored in `localStorage` or `sessionStorage`.
- Finance, security, audit, credentials, sessions, the authenticator key and
  auth answers are never saved on the device. Routes that carry a secret never
  enter the outbox.
- Navigation follows the role and sections that `/api/v1/auth/me/` returns;
  the API enforces them again on every request.

## Decisions

No architecture decision records yet. The first one goes in `docs/adr/`, from
the template of `lumina-w/engineering-standards`.
