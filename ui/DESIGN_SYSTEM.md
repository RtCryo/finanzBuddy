# finanzBuddy UI design system

This is finanzBuddy's part of the design system. The shared part, which is [part 1 of calendarBuddy's reference](https://github.com/RtCryo/calendarBuddy/blob/main/ui/DESIGN_SYSTEM.md#part-1-shared-foundations), defines everything that all homeBuddy products have in common: size and motion tokens, typography, layout and breakpoints, focus, buttons, icons, fields, the shell, page headings, the authentication layout, notices, badges, surfaces, and the empty, loading, and error states. It applies here unless this document says otherwise and is not repeated.

This document defines:

- finanzBuddy's [palette](#palette) and [components](#components),
- its [deviations](#deviations) from the shared part,
- the patterns that finanzBuddy owns for all products: [data tables](#data-tables), [numbered pagination](#numbered-pagination), the [side panel](#side-panel), and the [file drop zone](#file-drop-zone),
- patterns and [content conventions](#content-conventions) of finanzBuddy only.

The normative requirements are in the [`ui-design-system` capability](../openspec/specs/ui-design-system/spec.md); behavior is in the capability of each screen. The [documentation map](../docs/README.md#subsystem-map) lists code and history. Values are those of `src/index.css`.

## Palette

Tokens that the shared part marks as shared are copied unchanged. These are finanzBuddy's own values. Contrasts use the WCAG 2.2 formula; "soft" is `--color-primary-soft-surface`, "page" is `--color-page`.

| Token | Value | Use and contrast |
|---|---|---|
| `--color-primary` | `#167d68` | Primary action, accent text: 5.04:1 on white, 4.74:1 on page, 4.52:1 on soft; white text on it 5.04:1 |
| `--color-primary-dark` | `#116653` | Hover of a primary action, icons of icon buttons, everything selected: 6.89:1 on white, 6.47:1 on page, 6.18:1 on soft |
| `--color-focus` | `#167d68` | Focus outline: 5.04:1 on white, 4.74:1 on page |
| `--color-primary-soft-surface` | `#eaf5f1` | Active navigation, hover, selected row, current page, selected version. Primary text on it is close to the limit of 4.5:1, so selected text uses `--color-primary-dark` |
| `--color-primary-soft-border` | `#afcfc4` | Decorative border of a tag |
| `--color-page` | `#f6f8fb` | Page background |

Shared colors on these two surfaces:

| Color | On page | On soft |
|---|---|---|
| `--color-text-strong` | 13.29:1 | 12.68:1 |
| `--color-text` | 9.83:1 | 9.38:1 |
| `--color-text-muted` | 5.41:1 | 5.16:1 |
| `--color-control-border` | 3.77:1 | 3.60:1 |

Tokens that only finanzBuddy has:

| Token | Value | Use and contrast |
|---|---|---|
| `--color-table-header-surface` | `#f8fafc` | Header of a [data table](#data-tables): muted text on it 5.51:1 |
| `--color-drop-zone-surface` | `#fafcfd` | [Drop zone](#file-drop-zone) at rest: muted text on it 5.60:1 |
| `--color-positive-amount` | `#167d68` | Amount above zero: 5.04:1 on white, 4.52:1 on soft |
| `--color-negative-amount` | `#b54747` | Amount below zero: 5.31:1 on white, 4.76:1 on soft |
| `--color-metric-purple-bg`, `--color-metric-purple` | `#f2edfb`, `#7656a8` | Decorative metric icon, 4.99:1 |
| `--color-metric-teal-bg`, `--color-metric-teal` | `#e8f5f4`, `#287c78` | Decorative metric icon, 4.43:1; not for text |

The soft accent surface and the success surface have the same value but not the same meaning. What is selected or active uses the accent tokens; success tokens mark only what succeeded: the badge "Processed", a success notice, and the metric "Processed documents".

## Components

| Component | Role |
|---|---|
| `AppShell` | The shared shell with four destinations: Dashboard, Documents, Transaction history, Tag rules. Collapsed state in `finanzbuddy.sidebar-collapsed` |
| `IconButton`, `IconLink` | The shared icon button, and the same as a link ("Back to documents") |
| `Stepper` | The shared stepping control, with `previousDisabled` and `nextDisabled` for the first and last page |
| `ErrorNotice` | The shared error notice with "Retry", in place of data that could not be loaded |
| `MetricCard` | [Metric card](#metric-cards) |
| `Icons` | The shared icons and finanzBuddy's own in the same stroke style |
| `useListView` (`src/pages/`) | The loading behavior of [paged tables](#paged-tables) |

## Deviations

| Place | Shared rule | finanzBuddy | Reason |
|---|---|---|---|
| Stepping control | Both ends are always active | An end is disabled on the first and last page | A list has a beginning and an end, a calendar does not |
| Unknown address | Surface "Page not found" | Goes to the dashboard | Existing routing, which the style change left alone |
| Filter bar | Label above the field | No visible label above: the date fields carry "From" and "To" inside, the others name themselves by their placeholder or first option. All have an accessible name | Five filters stay in one row above the table |
| Authentication layout | The layout of sign-in and registration | None: authBuddy has these pages. While there is no token, one centered surface with a title, a text, and a button says what happens (`SessionScreen`); a failed sign-out is an error notice that stays in view above the page | finanzBuddy never asks for a password |
| Bottom padding of the page | Keeps the end free of the voice button | The same 88 px without a voice button | One layout in all products |

## Data tables

For lists with several values per entry: documents and transactions.

**Structure.** The table stands on a surface without inner padding. A toolbar above it holds the section title, below it the number of entries (`.list-count`), then search and filters. The table has `role="table"` with an accessible name, `row`, `columnheader`, and `cell`. Its wrapper (`.document-table-wrap`, `.transaction-table-wrap`) scrolls sideways.

| Part | Definition |
|---|---|
| Header | At least 44 px high, `--color-table-header-surface`, 11 px, 600, capitals with 0.04 em spacing, muted |
| Row | At least 56 px high, or 68 px with a second line and a symbol in the first cell; line below in `--color-border-subtle`, none below the last |
| Cell | 12 px in `--color-text`, 16 px between columns, 24 to 26 px at the sides |
| Columns | Fixed widths for dates, amounts, and codes; flexible ones with a minimum for names and descriptions |
| Hover, selected | Soft accent surface; a row stays selected while its details are open |

**Opening a row.** The whole row is the target. The first cell holds a link or a button with the class `.row-action`, which covers the row and has a complete name ("Open statement.csv, Processed", "View transaction details: Monthly rent"). Its focus outline lies inside the row (offset -3 px). There is no separate column for the action.

**Sorting.** A sortable header is a button of at least 44 px height with its label and a 14 px icon: both directions when inactive, otherwise the arrow of the active one. The header cell has `aria-sort`.

**Text and values.** Categories and types are neutral chips on one line that end with an ellipsis. Amounts follow the [content conventions](#content-conventions); an empty value is "—".

**Narrow.** Columns keep their width and the wrapper scrolls; the page never does. Toolbar and [page controls](#numbered-pagination) are outside the wrapper and stay in view. Filters flow into as many columns of at least 210 px as fit, at 680 px or less into one.

### Paged tables

- Rows of one table have the same height, so the controls below keep their place from page to page. In the transaction history, counterparty and description are cut after two lines; the details show them in full. A last page with fewer rows is shorter.
- Only the first load shows a loading text alone. Paging, sorting, and filtering keep the previous rows, dimmed to 60 % (`.rows-loading`), with `aria-busy` on the table and a status text in place of the number of entries, so nothing moves. Header and controls stay usable.
- A dimmed row cannot be opened (`aria-disabled`), because it is about to be replaced.
- When a load fails, `ErrorNotice` takes the place of the rows, because old rows under a new page number would mislead. The page controls stay.
- An answer that arrives after a newer request is ignored. Background updates of the shown page are silent.

## Numbered pagination

Below a table, separated by a line, at the right end of the row; at its left "Showing 21–40 of 437 transactions". At 900 px or less this text stands above the control.

The control is a `Stepper`, one outline of 44 px height, in a `nav` with a name. Between "Previous page" and "Next page" stand:

- **Numbers** (`.page-numbers`), where users jump to pages: parts of 44 by 44 px, 13 px, tabular figures, separated by a line in `--color-border`. Each is a button named "Page 3". The current one has the soft accent surface, `--color-primary-dark`, weight 700, and `aria-current="page"`. The first and last page are always there; left-out pages are an ellipsis, hidden from assistive technology.
- **A text** (`.stepper-text`), "Page 2 of 7", where stepping is enough, as in the document list.

An end without a page is disabled and stays visible. When the numbers need more room than there is, they scroll inside the control without a scrollbar, with the current page in view; both ends stay visible. Focus outlines lie inside the parts.

## Side panel

For the details of a row while the list keeps its place: `TransactionDetailsDialog`, a native modal `dialog` at the right edge.

| Part | Definition |
|---|---|
| Panel | Full height, 576 px wide and never wider than the window, white, border at the left, `--shadow-overlay`; backdrop `rgb(30 42 74 / 24%)`, so the selected row stays recognizable |
| Header | At least 68 px high with a line below: title (`h2`, 20 px, 700), then quiet icon buttons, Close last |
| Content | Scrolls on its own; 24 by 32 px padding. Sections have an `h3` of 17 px, 700 |
| Values | A `dl` with rows of at least 44 px: name muted 12 px at the left, value strong 14 px at the right, a line in between |
| Footer | Only while editing: a line above, 16 by 32 px padding, Cancel and then the primary action at the right; always in view |

- **Focus** moves into the panel and returns to the row that opened it. Escape and Close end it.
- **Narrow:** the panel fills the window; padding at the sides is 20 px, and the summary puts the amount below the name.
- **Versions** of an entry are tabs of 44 px on `--color-neutral-bg`; the selected one has the soft accent surface, a primary border, and `--color-primary-dark`. They scroll sideways inside their row and are disabled while editing.
- **Related entries** are rows of at least 44 px in the panel. Opening one replaces the content of the same panel without a loading layout in between; while editing they are disabled and a text says why.

## File drop zone

For choosing one file: `UploadPage`.

- **At rest:** at least 220 px high, dashed 1.5 px border in `--color-control-border`, radius 12 px, `--color-drop-zone-surface`, 24 px padding. Centered in it: a symbol of 24 px in a soft circle of 56 px, the instruction (14 px, bold), a hint (12 px, muted), and the secondary button "Browse files". The supported formats stand below the zone.
- **While dragging and with a file:** border in `--color-focus` and the soft accent surface. With a file, its name and size replace the instruction, and the button is "Choose a different file".
- **Keyboard:** the button opens the file selection. The native input is hidden and not a stop of its own.
- **Errors** are a notice in the form; the chosen file stays.
- **Progress** is a bar with a text and a percentage; the submit button is disabled and says what it is doing.

## finanzBuddy patterns

### Metric cards

A surface with a muted label, the number in strong text, and a decorative icon on a tint. An unknown value is "—", never zero. When the dashboard cannot be loaded, an error with "Retry" takes the place of the cards.

### Tags

- **Chip:** at least 30 px high, soft accent surface and border, strong 12 px text that wraps. With its quiet icon button "Remove tag Travel" it is at least 46 px high.
- **Choosing tags** (`TagSelection`): a search field over a list of suggestions of 44 px each, with "Create" as the last one when the name is new. The list lies above the content and scrolls. Changes are announced.
- **Filtering by tags** (`HistoryTagFilter`): a button that looks like a select (`.select-button`) opens a menu with checkboxes and the match rule. Escape and a click outside close it. At 680 px or less the menu stands in the flow of the page.

### Tag rules

The editor puts field, match, and value of a condition side by side, at 680 px or less below each other, with the quiet icon button "Remove condition 2" beside them. What happens to existing transactions is a separate step with two radio buttons, first "Leave existing tags unchanged"; its last button names the action.

## Content conventions

- Dates, amounts, and currencies are formatted only by `src/format.ts`.
- An amount always shows its sign when negative; color only supports it (`.amount-positive`, `.amount-negative`, `.amount-neutral`). The currency stands beside the amount or in its own column.
- A missing value is "—", a missing category "Uncategorized". Data that could not be loaded is never shown as zero or empty.
- An import names both numbers: "28 saved, 300 duplicates skipped".
- In the workspace, only the upload page says that documents stay private.

## Changing the UI

Follow the [shared checklist](https://github.com/RtCryo/calendarBuddy/blob/main/ui/DESIGN_SYSTEM.md#checklist-for-a-change). In addition:

1. A new shared pattern belongs in the shared reference first. A pattern that finanzBuddy owns changes here together with the code and is announced to the other products.
2. Record a deviation above with its reason, a new color pair with its contrast.
3. Run lint, tests, and build.
