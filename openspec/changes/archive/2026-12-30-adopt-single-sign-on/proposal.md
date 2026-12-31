# Proposal

## Why

finanzBuddy has its own sign-in form and keeps a 24-hour token in `localStorage`, where any script on the page can read it. The root change [`add-single-sign-on`](https://github.com/RtCryo/homeBuddy/blob/main/openspec/changes/add-single-sign-on/proposal.md) moves signing in to authBuddy and keeps users signed in. This change is finanzBuddy's part.

## What Changes

- A user without a sign-in is sent to authBuddy and returns to the requested page. This now includes Tag rules; today signing in from there leads to the dashboard.
- The token lives in memory only and is renewed without interrupting the user.
- An upload starts with a token that has enough time left, and is repeated once if the token expired during it.
- Signing out ends the sign-in of all products in this browser. If that fails, the user is told.
- The pages for signing in and creating an account are removed. `/login` and `/register` lead into the new flow.
- **BREAKING:** the UI's proxy forwards only the exchange, renewal, and sign-out to authBuddy. `/api/auth/login` and `/api/auth/register` on the finance host answer 404.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `user-auth-ui`: signing in through authBuddy, renewal, and signing out everywhere replace the own forms.
- `user-authentication`: accounts and passwords are no longer handled on the UI origin.
- `document-upload-ui`: uploads survive the end of a token.
- `compose-deployment`: the proxy forwards three paths only.

## Impact

- `ui/src/auth/`, `ui/src/api/client.ts`, `App.tsx`, `AppShell`, `UploadPage`, the removed `LoginPage`, `RegisterPage`, and `AuthLayout` with their styles and tests, `ui/nginx.conf`, and documentation.
- The API Gateway and the other services do not change; the gateway accepts the same tokens as before.
- **Order:** after authBuddy's [`add-sign-in-service`](https://github.com/RtCryo/authBuddy/blob/main/openspec/changes/archive/2026-12-30-add-sign-in-service/proposal.md) and the root part run in the installation. [`adopt-calendar-ui-style`](../2026-12-30-adopt-calendar-ui-style/proposal.md) also changes the shell; the two run one after the other, preferably that one first.
- **Local development:** the Vite server cannot sign in on its own host; signing in works in the stack started with `homebuddy up --build`.
