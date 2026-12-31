# Workspace Shell UI Specification

## Purpose

Defines the shared authenticated workspace shell and navigation so common actions stay discoverable without repeating the same controls.

## Requirements

### Requirement: Workspace navigation avoids a duplicate upload shortcut
The authenticated workspace navigation SHALL provide links to Dashboard, Documents, Transaction history, and Tag rules without a separate Upload a file item. The workspace root SHALL open the Dashboard. Users SHALL be able to start an upload from the Documents page.

#### Scenario: Navigate to document upload
- **WHEN** an authenticated user opens the Documents page
- **THEN** the page provides an Upload document action that opens the upload flow

#### Scenario: View workspace navigation
- **WHEN** an authenticated user views the workspace navigation
- **THEN** it contains Dashboard, Documents, Transaction history, and Tag rules links and no separate upload link

#### Scenario: Open the workspace root
- **WHEN** a user opens the workspace root while authenticated
- **THEN** the user is taken to the Dashboard

#### Scenario: Sign in without a requested destination
- **WHEN** a user signs in without first requesting another protected page
- **THEN** the user is taken to the Dashboard

### Requirement: The workspace uses the shared shell
The authenticated workspace SHALL use the shell defined by the root capability `homebuddy-ui-family`, with the finanzBuddy brand. "Documents" SHALL stay marked as the current destination on the upload page and on the details of a document. At 680 px or less the brand SHALL be reduced to its mark, so that all four destinations and sign-out fit at 360 px.

#### Scenario: Open a document
- **WHEN** a user opens the details of a document
- **THEN** "Documents" is marked in the navigation, and the page offers the way back to the list

#### Scenario: Collapse the sidebar
- **WHEN** a user collapses the sidebar, opens another page, and reloads it
- **THEN** the sidebar is still collapsed

#### Scenario: Phone
- **WHEN** a user views a workspace page at 360 px
- **THEN** Dashboard, Documents, Transaction history, Tag rules, and sign-out are visible as icons in one strip without scrolling

## Related implementation and history

- Documentation: [UI map](../../../docs/README.md#subsystem-map), [UI README](../../../ui/README.md), [UI design system](../../../ui/DESIGN_SYSTEM.md)
- Implementation: [`AppShell.tsx`](../../../ui/src/components/AppShell.tsx), [`DashboardPage.tsx`](../../../ui/src/pages/DashboardPage.tsx)
- History: [dashboard and workspace](../../changes/archive/2026-10-10-add-dashboard-page/), [document and transaction UI polish](../../changes/archive/2026-10-10-polish-document-transaction-ui/), [shared homeBuddy style](../../changes/archive/2026-12-30-adopt-calendar-ui-style/)
