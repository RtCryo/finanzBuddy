# User Authentication Specification

## Purpose

Defines how finanzBuddy recognizes users by authBuddy's tokens, so that only identified users can access document endpoints.

## Requirements

### Requirement: Authenticated requests are authorized
The system SHALL reject requests to protected endpoints when the JWT is missing, expired, invalid, not signed by a key from the identity service's JWKS, not issued by `homebuddy-auth`, not intended for the `finanzbuddy` audience, or missing the `exp`, `sub`, or `email` claim. An accepted token SHALL be mapped to exactly one local user by account id only, creating a new local user when none exists. The gateway SHALL NOT link an existing local user to an account by email at request time; existing users SHALL be linked by the operator migration step before registration opens, and a token whose email matches a local user that is not linked SHALL be rejected. The stored email SHALL follow the token claim and SHALL NOT be unique.

#### Scenario: Missing token
- **WHEN** a request reaches a protected endpoint without an Authorization header
- **THEN** the system returns a 401 Unauthorized error

#### Scenario: Expired token
- **WHEN** a request reaches a protected endpoint with an expired JWT
- **THEN** the system returns a 401 Unauthorized error

#### Scenario: Legacy gateway token
- **WHEN** a request carries an HS256 token issued by the gateway before the migration
- **THEN** the system returns a 401 Unauthorized error

#### Scenario: Token without expiry or audience
- **WHEN** a request carries a correctly signed token that has no `exp` or no `aud` claim
- **THEN** the system returns a 401 Unauthorized error

#### Scenario: Account whose email matches an unlinked legacy user
- **WHEN** an account that was not linked by the migration presents an email stored on an unlinked local user
- **THEN** the system returns a 401 Unauthorized error and the local user stays unlinked

#### Scenario: Email taken over from another account
- **WHEN** an account's email changes to an address that another local user still stores
- **THEN** the request succeeds and both local users keep their data

#### Scenario: New homeBuddy account opens finanzBuddy
- **WHEN** an account registered through calendarBuddy makes its first finanzBuddy request
- **THEN** a new local user is created for that account with no documents

### Requirement: Users are identified by their homeBuddy account
finanzBuddy SHALL NOT receive, check, or store passwords and SHALL NOT create accounts; both belong to authBuddy. It SHALL recognize users only by the tokens that authBuddy issues. Users that existed in finanzBuddy before the migration SHALL sign in at authBuddy with their previous password and SHALL see their previous data.

#### Scenario: Existing finanzBuddy user after migration
- **WHEN** a user who registered in finanzBuddy before the migration signs in at authBuddy with their old password
- **THEN** the gateway accepts the token, and the user sees their existing documents and transactions

#### Scenario: Password sent to finanzBuddy
- **WHEN** a client posts credentials to `/api/auth/login` on the finanzBuddy origin
- **THEN** the response is 404 and no service receives the credentials

## Related implementation and history

- Documentation: [API Gateway map](../../../docs/README.md#subsystem-map), [Gateway README](../../../api-gateway/README.md), [architecture](../../../docs/ARCHITECTURE.md)
- Implementation: [`SecurityConfig.java`](../../../api-gateway/src/main/java/com/finanzbuddy/api/security/SecurityConfig.java), [`HomeBuddyAccountResolver.java`](../../../api-gateway/src/main/java/com/finanzbuddy/api/security/HomeBuddyAccountResolver.java), [`User.java`](../../../api-gateway/src/main/java/com/finanzbuddy/api/entity/User.java)
- History: [API Gateway](../../changes/archive/2026-09-26-api-gateway/), [single sign-on](../../changes/archive/2026-12-30-adopt-single-sign-on/)
