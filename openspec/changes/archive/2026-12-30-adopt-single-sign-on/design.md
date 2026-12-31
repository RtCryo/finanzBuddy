# Design

## Context

The flow, cookies, and lifetimes are in the root [design](https://github.com/RtCryo/homeBuddy/blob/main/openspec/changes/add-single-sign-on/design.md); the endpoints and answers are in authBuddy's [design](https://github.com/RtCryo/authBuddy/blob/main/openspec/changes/archive/2026-12-30-add-sign-in-service/design.md).

Today `auth/storage.ts` keeps the token in `localStorage`, and `api/client.ts` adds it to requests and leads to `/login` on 401. `returnPath.ts` holds a list of allowed pages in which `/rules` is missing. nginx reads an upload completely before it forwards it, so the gateway checks the token only when the last byte has arrived.

## Goals / Non-Goals

**Goals:** no lost input, no loops of redirects, no upload that fails because a token expired.

**Non-Goals:** changes in the gateway, resumable uploads, a shared package for the products, and signing in from the Vite server.

## Decisions

### 1. One session module owns the token

`auth/session.ts` replaces `auth/storage.ts`. The module holds token, email, account id, and expiry in memory, and it alone calls `/api/auth/`. At start, the app calls `POST /api/auth/refresh` before it shows anything of the user:

| Answer | Result |
|---|---|
| 200 | The app opens |
| 401 | The browser goes to authBuddy |
| No answer, 429, 5xx | "Sign-in is temporarily unavailable", with new attempts at growing intervals up to 30 seconds and a button |
| Anything else, such as 403 | An error with a button; no redirect, because authBuddy has not said that the user is signed out |

Afterwards it renews when less than one minute is left, when the page becomes visible again, and once after a 401 from an API, whose request it then repeats once. A second 401 is shown as an error, so that a wrongly configured API causes no loop. Callers at the same time wait for the same renewal. The remaining time follows from `expiresInSeconds` and the monotonic clock (`performance.now()`) and is checked again when the page becomes visible, because timers stop while a device sleeps.

### 2. The way to authBuddy and back

The auth host is `auth.` plus the own host name without its first label; the address therefore needs no setting. State, verifier, and return path are stored in `sessionStorage` under `finanzbuddy.sign-in` and deleted when the callback page reads them. `/auth/callback` first removes the fragment from the address with `history.replaceState`, compares the state, exchanges the code, and opens the return path in place of itself. Every failure ends on this page with an explanation and "Try again"; nothing starts again by itself.

One case is not a failure. authBuddy's registration page is a history entry of its own, so the back button can lead there and on to a second answer with the same `state`. The tab therefore remembers the used `state` with its return path (`finanzbuddy.signed-in`); a callback that carries it while no sign-in is under way exchanges nothing and opens that page. Without this, the scenario "Back button after signing in" fails in a real browser after creating an account.

An exchange that gets no answer is not repeated, because a code is valid once. "Try again" starts a new authorization, which needs no password while the user is signed in.

### 3. Another account

If a renewal returns another `accountId` than before, the page reloads before the new token is used. So no request with the new token fills a page of the former account. The voice assistant's conversation ends with the reload.

### 4. Uploads

An upload renews first unless the token has at least five minutes left. If it still gets 401, it is repeated once like every other request; the progress starts again. The gateway checks the token before it stores anything, so no document is created twice. Unbuffered forwarding would check the token earlier but tie up the gateway for as long as a slow device sends.

### 5. The return path

`/rules` is added to the allowed pages. A test compares the list with the routes in `App.tsx`, so that a new page cannot be forgotten again.

### 6. Signing out

The button calls `POST /api/auth/logout`. After 204 the page discards the session and goes to authBuddy, whose sign-in page opens. Otherwise it stays and says that the user is still signed in, with "Try again". A page that the browser restores from its back/forward cache hides its content until a renewal has succeeded.

### 7. The proxy lists the allowed paths

One nginx location for exactly `/api/auth/token`, `/api/auth/refresh`, and `/api/auth/logout`, and one for the rest of `/api/auth/` with 404. The present protection of `/api/actuator` and `/api/internal` stays.

## Risks / Trade-offs

- [With a large upload the gateway refuses an expired token before it has read the body] → The proxy could turn that into an error other than 401, which would not be repeated. Checked with the 2.1.0 gateway and a 9.5 MiB file over a slow connection: the browser receives 401, the upload is repeated, and one document exists.
- [A request is repeated after 401 and runs twice] → The gateway answers 401 before it processes anything, so the first attempt had no effect.
- [Automatic refreshing of the document list keeps a sign-in alive in a forgotten tab] → Accepted; the 90 days still apply.
- [Blocked cookies: every start leads to authBuddy and back] → After a successful exchange the app opens with the token in memory. Each reload then takes the detour, but no loop arises.
- [Two tabs sign in at the same time] → State and verifier are separate per tab.

## Migration Plan

Released after authBuddy's new version runs. Users sign in once at the auth host. Old tokens are deleted from `localStorage` at the first start. **Rollback:** set the previous `FINANZBUDDY_VERSION`; its form works until authBuddy's `remove-direct-sign-in`.
