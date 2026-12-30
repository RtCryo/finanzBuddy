# Spec Delta

## ADDED Requirements

### Requirement: Uploads survive the end of a token
The UI SHALL renew the token before an upload unless it is valid for at least five more minutes. When an upload is refused because the token expired meanwhile, the UI SHALL renew and repeat it once with the same file. The user SHALL NOT have to choose the file again.

#### Scenario: Token expires during a slow upload
- **WHEN** an upload takes longer than the token is valid and the sign-in is active
- **THEN** the file is sent once more by itself, and exactly one document is created

#### Scenario: Sign-in has ended
- **WHEN** the renewal before an upload is refused
- **THEN** no file is sent, and the user signs in and returns to the upload page
