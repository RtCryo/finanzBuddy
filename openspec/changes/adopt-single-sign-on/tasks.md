# Tasks

## 1. Preparation

- [ ] 1.1 Confirm that authBuddy's `add-sign-in-service` and the root part run in the installation, and that `adopt-calendar-ui-style` is not in progress here. Create the branch `adopt-single-sign-on` from the updated `main`. Verify that the auth host opens and that the requirements modified here still match `openspec/specs/` apart from this change's edits.

## 2. Session

- [ ] 2.1 Implement the session module by design decision 1. Verify with tests and simulated time: start with 200, 401, 403, 429, 503, and no answer; renewal before expiry, on visibility, and after sleep; ten callers with one request; and a 401 that a second attempt does not cure.
- [ ] 2.2 Implement the way to authBuddy and the callback page by design decision 2. Verify with tests: PKCE against the published example of RFC 7636, both groups of hosts, every return path, foreign and malformed return paths, a missing or wrong state, a failed exchange, no answer, and that the code is gone from address and history.
- [ ] 2.3 Reload when the account changes, by design decision 3. Verify with a test that no request with the new token was sent before.
- [ ] 2.4 Delete the tokens of earlier versions at the start. Verify with a test that neither `localStorage` nor `sessionStorage` holds a token before, during, and after signing in.

## 3. User interface

- [ ] 3.1 Use the module in the API client and `ProtectedRoute`; lead `/login` and `/register` into the flow; add `/rules` to the return paths. Verify with tests every scenario of `user-auth-ui`, the comparison of routes and return paths, and editors for transactions and rules with input across a renewal and an outage.
- [ ] 3.2 Protect uploads by design decision 4. Verify with tests: enough time left, too little, 401 after sending, a refused renewal, and that no upload is sent more than twice.
- [ ] 3.3 Implement signing out by design decision 6. Verify with tests: 204, 503, no answer, two clicks, and a page restored by the back button.
- [ ] 3.4 Remove `LoginPage`, `RegisterPage`, `AuthLayout`, and their styles and tests. Verify with a search that no unused class or text remains.

## 4. Proxy

- [ ] 4.1 Forward only the three paths in `ui/nginx.conf` by design decision 7. Verify with a running container and a stand-in for authBuddy: `Cookie`, `Origin`, and `Set-Cookie` arrive unchanged, the client address too; `login`, `register`, `authorize`, and `session` get 404 without reaching it; and `/api/auth/../actuator/prometheus` and `/api/auth/../internal/documents/1/status` still get 404.

## 5. Documentation

- [ ] 5.1 Update `ui/README.md` (local development, start states), `ui/DESIGN_SYSTEM.md`, `docs/ARCHITECTURE.md` (endpoints, tokens), `docs/HOMEBUDDY_IDENTITY_MIGRATION.md` (checks that use `/api/auth/login`), and `docs/README.md`, and adapt the Purpose of `user-auth-ui` and `user-authentication` and their links to removed files when archiving. Verify with `python scripts/check_documentation_map.py` and that no text describes an own form or a stored token.

## 6. Completion

- [ ] 6.1 Run `npm run lint`, `npm test`, and `npm run build` in `ui/` and `openspec validate adopt-single-sign-on --strict`. Verify that all pass.
- [ ] 6.2 With the owner's consent, build and start the local stack. Verify in the browser under both groups of hosts: requested page, new tab, reload, two accounts in two tabs, signing out, and a restart of authBuddy while an editor is open.
- [ ] 6.3 In the same stack, upload a statement over a throttled connection so that the token expires during it. Verify that exactly one document exists.
- [ ] 6.4 Archive the change, then open the pull request.
