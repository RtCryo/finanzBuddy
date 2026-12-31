# Spec Delta

## ADDED Requirements

### Requirement: Users are identified by their homeBuddy account
finanzBuddy SHALL NOT receive, check, or store passwords and SHALL NOT create accounts; both belong to authBuddy. It SHALL recognize users only by the tokens that authBuddy issues. Users that existed in finanzBuddy before the migration SHALL sign in at authBuddy with their previous password and SHALL see their previous data.

#### Scenario: Existing finanzBuddy user after migration
- **WHEN** a user who registered in finanzBuddy before the migration signs in at authBuddy with their old password
- **THEN** the gateway accepts the token, and the user sees their existing documents and transactions

#### Scenario: Password sent to finanzBuddy
- **WHEN** a client posts credentials to `/api/auth/login` on the finanzBuddy origin
- **THEN** the response is 404 and no service receives the credentials

## REMOVED Requirements

### Requirement: User can register
**Reason**: Accounts are created only at the auth host, not on the UI origin.

**Migration**: See authBuddy's capabilities `account-identity` and `sign-in-ui`.

### Requirement: User can log in
**Reason**: Passwords are entered only at the auth host, not on the UI origin.

**Migration**: See "Users are identified by their homeBuddy account" and the root capability `homebuddy-single-sign-on`.
