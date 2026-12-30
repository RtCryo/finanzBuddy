# Spec Delta

## ADDED Requirements

### Requirement: The upload page says that documents stay private
The upload page SHALL say once that uploaded files are only available to the user's own account. No other workspace page SHALL repeat it.

#### Scenario: Before uploading
- **WHEN** a user opens the upload page
- **THEN** the statement is visible without selecting a file

#### Scenario: Other pages
- **WHEN** a user opens the dashboard or the transaction history
- **THEN** the statement is not shown
