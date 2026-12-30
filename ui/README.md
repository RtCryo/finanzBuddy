# finanzBuddy UI

The finanzBuddy web interface. A React 19 + TypeScript single-page application built with Vite and styled with Tailwind CSS.

Documentation map: [UI implementation, capabilities, and history](../docs/README.md#subsystem-map) · [UI design system](DESIGN_SYSTEM.md), which builds on [calendarBuddy's shared reference](https://github.com/RtCryo/calendarBuddy/blob/main/ui/DESIGN_SYSTEM.md) · [cross-service architecture](../docs/ARCHITECTURE.md).

## What it does

- Signing in once for all homeBuddy products at authBuddy, and signing out of all of them (see [signing in](#signing-in)).
- Upload financial documents (`CSV`) with a document type tag.
- List uploaded documents and poll for processing status updates.
- View normalized transactions for processed documents.
- Review transaction history with combined text, date, category, and reusable personal-tag filters; tag matching supports all selected tags (AND) or any selected tag (OR).
- Edit a transaction's category and current tags together in its detail panel. Personal tags remain available for reuse after their last assignment is removed.
- Manage personal tag rules at `/rules`: choose an existing tag or create one while saving a rule, combine Counterparty, Description, or Category conditions with AND/OR, choose an available category or create a personal category in a Category condition, and decide whether create, edit, or delete should affect existing transactions. Rules apply automatically to future imports.
- Inspect transactions from history or processed documents and browse snapshots.
- Compare other expenses with the same counterparty inside the shared details panel. The section
  shows latest negative expenses across owned processed documents using exact case/whitespace
  matching, independent of list filters and historical snapshot selection. Selectable rows show
  Value date and signed amount/currency, newest dates first (undated last). Load more appends
  pages of 20; loading, empty, missing-counterparty, and retry states do not block category editing.
  Select a related expense to open its latest details in the same panel. Save or cancel category
  edits before navigating. Closing returns focus to the original list row and preserves list state.
- Download the original document from the document detail screen.

## Signing in

finanzBuddy has no sign-in form. `src/auth/session.ts` is the only owner of the token and the only caller of `/api/auth/`; the token, email, and account id live in memory only. A visitor without a sign-in goes to `auth.<base>` (the own host name with `auth` as its first label) with PKCE and comes back to `/auth/callback`; `/login` and `/register` lead into the same flow. The token lasts 15 minutes and is renewed when less than one minute is left, when the page becomes visible again, and once after an API answers 401. An upload starts with at least five minutes left. `sessionStorage` holds only the state, verifier, and return path of a sign-in that is under way, and afterwards the used state with its page, so that the back button does not end on an error.

| State | What the user sees |
|---|---|
| First renewal under way | "Signing you in…" and nothing of the account |
| authBuddy unreachable, 429, or 5xx before the app opened | "Sign-in is temporarily unavailable", with new attempts and a button |
| The same while a page is open | The page stays; a request that needs a new token says that signing in is temporarily unavailable |
| 401 from the renewal | authBuddy's sign-in page |
| Another answer, such as 403 | "Signing in did not work" with a button, and no redirect |
| Exchange on the callback page fails | "Signing in did not work"; nothing starts again by itself |
| Signing out fails | A notice that the user is still signed in, with "Try again" |

## Prerequisites

- Node.js 26+ (the production image uses `node:26-alpine`)
- npm

## Local development

The UI runs as part of the central homeBuddy stack. From the homeBuddy workspace root, `scripts/homebuddy.sh up --build` builds it from this working tree. Import the homeBuddy CA (see the workspace README) and open `https://finanz.localhost`. Signing in works only in this stack, because authBuddy accepts no other origin.

The checks need no backend:

```bash
cd ui
npm install
npm run lint
npm run test
npm run build
```

`npm run dev` still starts the Vite dev server on `http://localhost:5173`. It proxies `/api/auth/` to authBuddy and other `/api/` requests to the API Gateway, but it cannot sign in: authBuddy refuses its origin. Use the stack to try the application, and the tests while developing.

## Available scripts

| Script | Description |
|--------|-------------|
| `npm run dev` | Start the Vite dev server with HMR and API proxy. |
| `npm run build` | Type-check and build the production bundle to `dist/`. |
| `npm run preview` | Preview the production build locally. |
| `npm run lint` | Run Oxlint. |
| `npm run test` | Run the Vitest suite. |

## Environment variables

All variables are optional for the UI build.

| Variable | Description | Default |
|----------|-------------|---------|
| `VITE_API_PROXY_TARGET` | Target URL for other `/api/` requests in Vite. | `http://localhost:8080` |
| `VITE_AUTH_PROXY_TARGET` | Target URL for `/api/auth/` in Vite. | `http://localhost:8090` |

Create `ui/.env` if you need to override the proxy target:

```bash
VITE_API_PROXY_TARGET=http://localhost:8080
```

The backend service key and authBuddy JWKS settings of the stack are configured in `finanzBuddy/.env`, which the root bootstrap creates from [`.env.example`](../.env.example).

## Docker

Build the image alone from the repository root:

```bash
docker build -t finanzbuddy-ui ./ui
```

In the central stack, `scripts/homebuddy.sh up --build` builds and starts it. Its nginx listens on port 8080 behind the central Traefik, forwards only `/api/auth/token`, `/api/auth/refresh`, and `/api/auth/logout` to `auth:8080` over `finanzbuddy-identity` (everything else under `/api/auth/` is 404), and sends other `/api/` requests to `finanzbuddy-api-gateway:8080` over the same network, except `/api/actuator` and `/api/internal`, which return 404. No host port is published.

## Project structure

```
ui/
├── Dockerfile          # Multi-stage production build
├── nginx.conf          # Nginx runtime config with /api proxy
├── index.html          # Vite entry point
├── package.json        # Scripts and dependencies
├── tsconfig*.json      # TypeScript configuration
├── vite.config.ts      # Vite + Tailwind + API proxy config
└── src/                # Application source
```

The [documentation map](../docs/README.md#subsystem-map), [current rule requirements](../openspec/specs/transaction-tag-rules/spec.md), and [archived change](../openspec/changes/archive/2026-11-03-add-transaction-tag-rules/) connect this page to its implementation and behavior history.

The authenticated `/rules` page is implemented in `src/pages/RulesPage.tsx`; its API calls live in
`src/api/rules.ts`. The rule list has loading, empty, and recoverable error states. The editor uses
repeatable flat condition rows and shows AND/OR only after a second condition is added. Before
submitting a mutation, a separate choice defaults to leaving existing transaction tags unchanged.
Category rows load choices from `/transactions/categories`, retain older condition values not in
that list, and offer creation of a personal category within the rule mutation. The choice travels
in the mutation request, and the rule, tag, and category lists refresh after a successful save.
