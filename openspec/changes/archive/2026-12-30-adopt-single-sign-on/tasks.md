# Tasks

## 1. Preparation

- [ ] 1.1 Confirm that authBuddy's `add-sign-in-service` and the root part run in the installation, and that `adopt-calendar-ui-style` is not in progress here. Create the branch `adopt-single-sign-on` from the updated `main`. Verify that the auth host opens and that the requirements modified here still match `openspec/specs/` apart from this change's edits. *Open: the branch was created from the updated `main`, `adopt-calendar-ui-style` is archived, and the modified requirements match. authBuddy 2.2.0 is released, but the root part was not yet merged, so it does not run in the installation.*

## 2. Session

- [x] 2.1 Implement the session module by design decision 1. Verify with tests and simulated time: start with 200, 401, 403, 429, 503, and no answer; renewal before expiry, on visibility, and after sleep; ten callers with one request; and a 401 that a second attempt does not cure.
- [x] 2.2 Implement the way to authBuddy and the callback page by design decision 2. Verify with tests: PKCE against the published example of RFC 7636, both groups of hosts, every return path, foreign and malformed return paths, a missing or wrong state, a failed exchange, no answer, and that the code is gone from address and history.
- [x] 2.3 Reload when the account changes, by design decision 3. Verify with a test that no request with the new token was sent before.
- [x] 2.4 Delete the tokens of earlier versions at the start. Verify with a test that neither `localStorage` nor `sessionStorage` holds a token before, during, and after signing in.

## 3. User interface

- [x] 3.1 Use the module in the API client and `ProtectedRoute`; lead `/login` and `/register` into the flow; add `/rules` to the return paths. Verify with tests every scenario of `user-auth-ui`, the comparison of routes and return paths, and editors for transactions and rules with input across a renewal and an outage.
- [x] 3.2 Protect uploads by design decision 4. Verify with tests: enough time left, too little, 401 after sending, a refused renewal, and that no upload is sent more than twice.
- [x] 3.3 Implement signing out by design decision 6. Verify with tests: 204, 503, no answer, two clicks, and a page restored by the back button.
- [x] 3.4 Remove `LoginPage`, `RegisterPage`, `AuthLayout`, and their styles and tests. Verify with a search that no unused class or text remains.

## 4. Proxy

- [x] 4.1 Forward only the three paths in `ui/nginx.conf` by design decision 7. Verify with a running container and a stand-in for authBuddy: `Cookie`, `Origin`, and `Set-Cookie` arrive unchanged, the client address too; `login`, `register`, `authorize`, and `session` get 404 without reaching it; and `/api/auth/../actuator/prometheus` and `/api/auth/../internal/documents/1/status` still get 404. *Checked with `nginxinc/nginx-unprivileged` 1.31.7 and an nginx stand-in that echoes what it receives.*

## 5. Documentation

- [x] 5.1 Update `ui/README.md` (local development, start states), `ui/DESIGN_SYSTEM.md`, `docs/ARCHITECTURE.md` (endpoints, tokens), `docs/HOMEBUDDY_IDENTITY_MIGRATION.md` (checks that use `/api/auth/login`), and `docs/README.md`, and adapt the Purpose of `user-auth-ui` and `user-authentication` and their links to removed files when archiving. Verify with `python scripts/check_documentation_map.py` and that no text describes an own form or a stored token.

## 6. Completion

- [x] 6.1 Run `npm run lint`, `npm test`, and `npm run build` in `ui/` and `openspec validate adopt-single-sign-on --strict`. Verify that all pass.
- [ ] 6.2 With the owner's consent, build and start the local stack. Verify in the browser under both groups of hosts: requested page, new tab, reload, two accounts in two tabs, signing out, and a restart of authBuddy while an editor is open. *Open for the installation: the local stack was not started or changed. The listed steps were checked in a separate Compose project with its own names, networks, and volumes, under `*.sso.test` and `*.localhost`, with a headless browser, the released authBuddy 2.2.0 and gateway and parser 2.1.0, and this UI and proxy. The central Traefik was not part of it.*
- [x] 6.3 In the same stack, upload a statement over a throttled connection so that the token expires during it. Verify that exactly one document exists. *Checked in that separate project: a 9.5 MiB file at 21 KiB/s, started with just over five minutes left; the gateway answered 401, the upload was repeated, and the database held one document.*
- [x] 6.4 Archive the change, then open the pull request.
