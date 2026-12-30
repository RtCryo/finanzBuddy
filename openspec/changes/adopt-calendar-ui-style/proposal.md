# Proposal

## Why

finanzBuddy still has the look that calendarBuddy has left behind: a top bar and a footer around every page, native select arrows beside custom ones, text characters as icons, and lists that disappear while the next page loads. The root change [`adopt-calendar-ui-style`](https://github.com/RtCryo/homeBuddy/blob/main/openspec/changes/adopt-calendar-ui-style/proposal.md) makes calendarBuddy the shared reference; this change brings finanzBuddy to it.

## What Changes

- **Shell.** Top bar, breadcrumb, avatar, and footer are removed. Email and sign-out stand at the foot of the sidebar, which can be collapsed to icons. At 680 px or less it becomes one strip with the brand mark, four icons, and sign-out.
- **Headings.** One line with the title and the main action; the descriptions that repeat the title are removed.
- **Controls.** Fields and filters are 46 px high, selects have one arrow with even insets, and unambiguous actions such as edit, delete, close, and download are icon buttons of 44 px.
- **Paging.** Previous and next are the ends of one segmented control in the document list and the transaction history. The previous rows stay visible while a page loads.
- **Icons.** SVGs in one stroke style replace characters such as `▤` and `◷`.
- **Colors.** Teal stays. The soft accent surface becomes visible, strong text takes the shared navy, and success colors mark only success.
- **Privacy.** The sentence in the footer is removed; the upload page keeps its card "Your documents stay private".
- `ui/DESIGN_SYSTEM.md` shrinks to finanzBuddy's palette, its deviations, and the patterns it owns for all products.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `ui-design-system`: calendarBuddy's reference defines the shared anatomy; finanzBuddy's owns tables, numbered pagination, the side panel, and the drop zone.
- `workspace-shell-ui`: the shared shell with four destinations; the privacy sentence leaves the shell.
- `document-upload-ui`: the upload page says that documents stay private.
- `transaction-view-ui`: the page controls form one segmented control and stay in place while loading.
- `document-list-ui`: paging through documents works the same way.

## Impact

- `ui/src/index.css`, `ui/src/components/`, every page in `ui/src/pages/` except sign-in and registration, their tests, `ui/DESIGN_SYSTEM.md`, `ui/AGENTS.md`, and `docs/README.md`.
- No change to routes, API, services, or data.
- **Order:** after calendarBuddy's [`publish-shared-ui-reference`](https://github.com/RtCryo/calendarBuddy/pull/65). `adopt-single-sign-on` also edits the shell and comes before or after this change, not at the same time.
- **Users:** sign-out moves from the upper right to the foot of the sidebar.
