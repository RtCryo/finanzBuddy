# Spec Delta

## ADDED Requirements

### Requirement: Loading keeps the transaction history in place
While another page, sorting, or filter result loads, the transaction history SHALL keep showing the previous rows and page controls with a loading status, and the page controls SHALL keep their position as long as the number of rows is the same. Rows that are about to be replaced SHALL NOT open. When loading fails, an error with a way to try again SHALL take the place of the rows.

#### Scenario: Page forward repeatedly
- **WHEN** a user activates "Next page" several times in a history with full pages
- **THEN** the control stays under the pointer, and the rows are replaced when each page has loaded

#### Scenario: Select a row while loading
- **WHEN** a user activates a row while the next page loads
- **THEN** no details of a transaction from the previous page open

#### Scenario: Loading fails
- **WHEN** the next page cannot be loaded
- **THEN** an error with a way to try again is shown, and rows of another page are not shown under the new page number

## MODIFIED Requirements

### Requirement: Transaction history pagination supports direct page navigation
The system SHALL present transaction results with numbered pagination. The current page SHALL be visually distinct, and the first and last page numbers SHALL remain directly selectable. When the page count cannot be shown compactly, the system SHALL use ellipses while retaining the first page, last page, and a small range around the current page. Previous and next controls SHALL be icon-only, remain visible when unavailable, and expose accessible names. They SHALL be the two ends of one segmented control with the page numbers between them. On narrow screens the numbers SHALL scroll inside the control while previous and next stay visible.

#### Scenario: Jump to a numbered page
- **WHEN** the user selects an available page number
- **THEN** the page displays that page of transaction results and marks its number as current

#### Scenario: Jump directly to the first or last page
- **WHEN** the page count is greater than one
- **THEN** the user can select page 1 or the last page number directly, including when intermediate numbers are collapsed with ellipses

#### Scenario: Navigate at a page boundary
- **WHEN** the user is on the first or last page
- **THEN** the unavailable previous or next arrow remains visible and is disabled

#### Scenario: Condense a long page list
- **WHEN** the transaction history has many pages
- **THEN** the paginator shows the first and last page numbers, a compact range around the current page, and ellipses for omitted page numbers

#### Scenario: Many pages on a phone
- **WHEN** a user views the page controls of a long history at 360 px
- **THEN** previous, the current page, and next are visible, and the page does not scroll sideways
