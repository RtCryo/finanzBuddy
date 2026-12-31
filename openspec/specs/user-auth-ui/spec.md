# User Authentication UI Specification

## Purpose

Defines how the finanzBuddy UI signs users in through authBuddy, keeps and renews their access token, and signs them out.

## Requirements

### Requirement: Protected routes require authentication
The system SHALL lead users without a sign-in to authBuddy when they access protected routes and SHALL retain a safe internal destination with path, query, and hash for navigation after signing in. Every page of the workspace SHALL be a possible destination. Without a safe destination, the Dashboard SHALL open.

#### Scenario: Deep link without token
- **WHEN** an unauthenticated user visits a protected document detail page
- **THEN** authBuddy's sign-in page opens, and the requested document opens after signing in

#### Scenario: Direct link to another protected workspace page
- **WHEN** an unauthenticated user visits a protected workspace page such as `/transactions` with a query or hash
- **THEN** authBuddy's sign-in page opens, and the page opens after signing in with the same path, query, and hash

### Requirement: Users sign in through authBuddy
The UI SHALL obtain its token as the root capability `homebuddy-single-sign-on` defines, as client `finanzbuddy` with the callback page `/auth/callback`, and SHALL NOT offer forms for signing in or creating an account. `/login` and `/register` SHALL lead into this flow or, for a signed-in user, to the requested page. The callback page SHALL remove the code from the address before it uses it. If signing in fails, it SHALL explain so and offer to try again, and SHALL NOT start again by itself.

#### Scenario: Requested page
- **WHEN** a visitor without a sign-in opens `/rules`
- **THEN** authBuddy's sign-in page opens, and after signing in the browser shows `/rules`

#### Scenario: Old bookmark
- **WHEN** a signed-in user opens `/login?next=//example.com`
- **THEN** the dashboard opens and no other site

#### Scenario: Exchange fails
- **WHEN** the code has expired or the state does not match
- **THEN** the page explains that signing in did not work and offers to try again, and nothing is repeated without the user

#### Scenario: Back button after signing in
- **WHEN** a user presses back right after signing in
- **THEN** the callback page does not appear and no code is used twice

### Requirement: The session is renewed without interrupting the user
The UI SHALL keep the token only in memory and SHALL renew it as `homebuddy-single-sign-on` defines, before it expires, when the page becomes visible again, and once when an API answers 401, repeating that request once. Simultaneous requests SHALL share one renewal. While authBuddy cannot be reached, an open page SHALL stay with its input, and a page being opened SHALL say that signing in is temporarily unavailable and try again. When a renewal returns another account, the UI SHALL discard everything of the former account before it uses the new token. Tokens that earlier versions left in browser storage SHALL be deleted at the start.

#### Scenario: Open editor
- **WHEN** a user edits a transaction or a tag rule for 40 minutes and saves it
- **THEN** it is saved without a sign-in page, a reload, or lost input

#### Scenario: authBuddy unavailable at the start
- **WHEN** a user opens the app while authBuddy restarts
- **THEN** the page says that signing in is temporarily unavailable, and opens by itself when authBuddy is back

#### Scenario: Request with an expired token
- **WHEN** several API requests get 401 at the same time and the sign-in is active
- **THEN** one renewal follows, each request is repeated once, and the user notices nothing

#### Scenario: API refuses new tokens
- **WHEN** an API also answers 401 to the repeated request
- **THEN** the UI shows an error and does not redirect in a loop

#### Scenario: Another account signed in
- **WHEN** another account has signed in through a second tab and this tab renews
- **THEN** it loads again for the new account, and no data or input of the former one is stored under the new account

### Requirement: Users can sign out of all products
The workspace SHALL offer a sign-out action that ends the sign-in at authBuddy for all products in this browser, discards finanzBuddy's session and data, and opens the sign-in page. When authBuddy cannot be reached, the UI SHALL say that the user is still signed in.

#### Scenario: Sign out
- **WHEN** a signed-in user activates sign-out
- **THEN** the sign-in page opens, and protected pages are not reachable without signing in again

#### Scenario: Signing out fails
- **WHEN** authBuddy cannot be reached
- **THEN** the page stays, says that the user is still signed in, and offers to try again

#### Scenario: Back after signing out
- **WHEN** a user presses the browser's back button after signing out
- **THEN** no data of the account is shown

## Related implementation and history

- Documentation: [UI map](../../../docs/README.md#subsystem-map), [UI README](../../../ui/README.md), [UI design system](../../../ui/DESIGN_SYSTEM.md)
- Implementation: [`session.ts`](../../../ui/src/auth/session.ts), [`ProtectedRoute.tsx`](../../../ui/src/auth/ProtectedRoute.tsx), [`SignInCallbackPage.tsx`](../../../ui/src/pages/SignInCallbackPage.tsx), [`client.ts`](../../../ui/src/api/client.ts), [`nginx.conf`](../../../ui/nginx.conf)
- History: [initial UI](../../changes/archive/2026-09-28-ui/), [dashboard and authentication](../../changes/archive/2026-10-10-add-dashboard-page/), [single sign-on](../../changes/archive/2026-12-30-adopt-single-sign-on/)
