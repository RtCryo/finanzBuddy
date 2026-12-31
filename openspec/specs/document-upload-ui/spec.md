# Document Upload UI Specification

## Purpose

Allows authenticated users to upload financial documents and tag them by type before sending them to the API Gateway.

## Requirements

### Requirement: User can select a file
The system SHALL provide a file drop zone and file picker that accept the supported document formats.

#### Scenario: Select CSV file
- **WHEN** a user selects a `.csv` file
- **THEN** the file is ready for upload

#### Scenario: Drag and drop a supported file
- **WHEN** a user drops a supported file into the upload area
- **THEN** the file is selected and ready for upload

### Requirement: User must select a document type
The system SHALL require the user to choose a document type before upload.

#### Scenario: Type selected
- **WHEN** a user chooses `CSV` from the type dropdown
- **THEN** the upload request includes `type=CSV`

#### Scenario: Missing type
- **WHEN** a user tries to upload without selecting a type
- **THEN** the UI shows a validation error and does not submit

### Requirement: Upload shows progress and result
The system SHALL display upload progress and the final server response.

The upload page SHALL follow the approved English-language application shell and visual design.

#### Scenario: Successful upload
- **WHEN** the file and type are submitted
- **THEN** the UI shows a success message and the new document appears in the list

#### Scenario: Upload failure
- **WHEN** the server returns an error
- **THEN** the UI displays the error message

### Requirement: The upload page says that documents stay private
The upload page SHALL say once that uploaded files are only available to the user's own account. No other workspace page SHALL repeat it.

#### Scenario: Before uploading
- **WHEN** a user opens the upload page
- **THEN** the statement is visible without selecting a file

#### Scenario: Other pages
- **WHEN** a user opens the dashboard or the transaction history
- **THEN** the statement is not shown

### Requirement: Uploads survive the end of a token
The UI SHALL renew the token before an upload unless it is valid for at least five more minutes. When an upload is refused because the token expired meanwhile, the UI SHALL renew and repeat it once with the same file. The user SHALL NOT have to choose the file again.

#### Scenario: Token expires during a slow upload
- **WHEN** an upload takes longer than the token is valid and the sign-in is active
- **THEN** the file is sent once more by itself, and exactly one document is created

#### Scenario: Sign-in has ended
- **WHEN** the renewal before an upload is refused
- **THEN** no file is sent, and the user signs in and returns to the upload page

## Related implementation and history

- Documentation: [UI map](../../../docs/README.md#subsystem-map), [UI README](../../../ui/README.md)
- Implementation: [`UploadPage.tsx`](../../../ui/src/pages/UploadPage.tsx), [`ui/src/api/documents.ts`](../../../ui/src/api/documents.ts)
- History: [initial UI](../../changes/archive/2026-09-28-ui/), [shared homeBuddy style](../../changes/archive/2026-12-30-adopt-calendar-ui-style/), [single sign-on](../../changes/archive/2026-12-30-adopt-single-sign-on/)
