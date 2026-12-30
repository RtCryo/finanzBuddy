# Spec Delta

## ADDED Requirements

### Requirement: Users can page through documents
When the documents do not fit on one page, the list SHALL offer previous and next as icons at the ends of one segmented control with the current page and the number of pages between them. While another page or a search result loads, the previous rows SHALL stay visible with a loading status. Automatic polling SHALL NOT show a loading status or move anything by itself.

#### Scenario: Next page
- **WHEN** a user activates "Next page"
- **THEN** the previous rows stay until the next ones have loaded, and the control keeps its position if both pages have equally many rows

#### Scenario: Last page
- **WHEN** the last page is shown
- **THEN** next stays visible and is disabled

#### Scenario: Polling
- **WHEN** the list refreshes automatically and nothing has changed
- **THEN** nothing on the page moves or flickers
