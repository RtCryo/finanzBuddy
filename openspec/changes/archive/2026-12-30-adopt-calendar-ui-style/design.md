# Design

## Context

See [proposal.md](proposal.md) and the root [design](https://github.com/RtCryo/homeBuddy/blob/main/openspec/changes/adopt-calendar-ui-style/design.md), whose decisions 3 to 8 (palette, headings, privacy sentence, dense data, side panel, narrow strip) apply here and are not repeated.

`ui/src/index.css` has 3,252 lines, mostly styles per page. Every page renders `AppShell` itself. The transaction history replaces the table and hides the page controls while it loads, except for a change of the tag filter.

## Goals / Non-Goals

**Goals:** shared classes and components in place of styles per page; the same behavior and data density as before.

**Non-Goals:** the sign-in and registration pages, new features, and a change of calendarBuddy's components.

## Decisions

### 1. Foundations first, then page by page

`Icons`, `IconButton`, `Stepper`, and the shared CSS are copied from calendarBuddy. The shell follows, then one page per commit, each removing the styles it no longer needs. Every intermediate state works, and a review sees one page at a time.

*Alternative:* a new stylesheet beside the old one until all pages have moved. Rejected: both would define `.button` and `.field`, and their order would decide the result.

### 2. The shell stays where the pages render it

Pages keep wrapping themselves in `AppShell`. The collapsed state is read from `localStorage` (`finanzbuddy.sidebar-collapsed`), so it survives a change of page. A layout route would be cleaner, but it changes the tests of every page without a visible benefit.

"Documents" is marked for every path below `/documents`; `NavLink` without `end` does this. `scrollbar-gutter: stable` keeps the horizontal position.

### 3. What becomes an icon button

| Action | Accessible name |
|---|---|
| Edit in the detail panel | "Edit transaction" |
| Close the detail panel | "Close transaction details" |
| Download a document | "Download original file {name}" |
| Back on the document page | "Back to documents" |
| Edit and delete a rule | "Edit rule for {tag}", "Delete rule for {tag}" |
| Remove a condition | "Remove condition {n}" |
| Previous and next page | "Previous page", "Next page" |

"Upload document", "New rule", "Clear filters", "Add condition", Save, Cancel, "Retry", "Load more", and the choices about existing transactions keep their text. Two rules can add the same tag; their buttons then have the same name, but each stands in the list item that states its conditions.

### 4. Page controls

The document list uses `Stepper` with "Page 2 of 7" between previous and next. The history puts the page numbers between them, in the same outline; the current page has the accent surface and `aria-current`. At 680 px or less the numbers scroll inside the control, and previous and next stay visible.

### 5. Loading keeps the rows

Paging, sorting, and filtering keep the previous rows, dimmed and with `aria-busy`, and a status text that takes no height. Only the first load shows a loading state alone. A row of the previous page cannot be opened while the next one loads, so that no wrong transaction appears. When an error occurs, the previous rows go away and the error with a retry takes their place, as an old page under a new page number would mislead.

A last page with fewer rows is shorter. The controls then stand higher, which the contract accepts because it concerns pages with equally many rows.

### 6. Accent instead of success

Active navigation, selected row, current page, and selected tab of a version change to `--color-primary-soft-surface` with `--color-primary-dark`. The processed badge, success notices, and the icon of the metric "Processed documents" stay success. The other metric icons are decorative and keep their tones.

## Risks / Trade-offs

- [Removing old styles breaks a page that nobody looks at] → The last task lists every remaining class of `index.css` and checks its use; each page is viewed at four widths.
- [Tests find elements by text that becomes an icon] → The accessible names above keep `getByRole` queries working; a test changes only where a name in the table differs from today.
- [`TransactionDetailsDialog` is complex: versions, focus, scroll position] → Only its header, fields, and buttons change; its logic and its tests for focus return stay.
- [`add-single-sign-on` edits `AppShell` too] → One after the other; the second one rebases.
