# Tasks

## 1. Foundations

- [x] 1.1 Confirm that calendarBuddy's `publish-shared-ui-reference` is merged and that `adopt-single-sign-on` is not in progress here, then create the branch `adopt-calendar-ui-style` from the updated `main`. Verify that the requirements modified here still match `openspec/specs/` apart from this change's edits.
- [x] 1.2 Change the tokens by root design decision 3, and move accent uses of success colors to the accent tokens (design decision 6). Verify the documented contrasts by calculation, and by search that success tokens remain only where something succeeded.
- [x] 1.3 Add `Icons`, `IconButton`, and `Stepper` and the shared styles for buttons, fields, selects, checkboxes, notices, surfaces, and headings. Verify with component tests for accessible name, tooltip, disabled state, and focus inside the segmented control.

## 2. Shell and headings

- [x] 2.1 Replace the shell by design decision 2, with collapsing and strip. Verify with tests: four links, email, sign-out, the marked "Documents" on `/documents/upload` and `/documents/1`, the remembered collapsed state, a browser without storage, and unchanged accessible names in every form.
- [x] 2.2 Remove `description` from `PageHeading` and adapt all pages. Verify that every page has exactly one `h1`, and that no removed text said something the page does not show.

## 3. Pages

- [x] 3.1 Dashboard: icons and metric cards. Verify that its tests pass and no text character serves as an icon.
- [x] 3.2 Documents: search field, icons, empty state, and paging by design decisions 4 and 5. Verify with tests: next, last page, a slow response, a failed response, search, and polling without a loading status.
- [x] 3.3 Upload: field, drop zone, icons, and the privacy card as the only statement. Verify that its tests pass and that a search finds the statement on no other page.
- [x] 3.4 Document details: back, download, information, states, and table. Verify that its tests pass, including the names in design decision 3.
- [x] 3.5 Transaction history: filters, sort icons, page controls, and loading by design decisions 4 and 5. Verify with tests: paging, sorting, and filtering keep the rows, a row cannot be opened meanwhile, an outdated response is ignored, and a failed one shows the error.
- [x] 3.6 Detail panel: header, fields, select, version tabs, tags, and actions. Verify that its existing tests for editing, versions, related expenses, and focus return pass, and that a full-width panel on a narrow screen reaches its actions.
- [x] 3.7 Tag rules: list, editor, and choice. Verify that its tests pass with the names in design decision 3.
- [x] 3.8 Remove unused styles. Verify with a search that every class in `index.css` is used and that sign-in and registration look as before.

## 4. Documentation

- [x] 4.1 Rewrite `ui/DESIGN_SYSTEM.md`: link to the shared reference, palette with contrasts, deviations with rationale, and the complete definition of the four patterns that finanzBuddy owns. Verify that no shared pattern is described twice and every value matches the code.
- [x] 4.2 Update `ui/AGENTS.md`, `ui/README.md`, and `docs/README.md`. Verify with `python scripts/check_documentation_map.py`.

## 5. Completion

- [x] 5.1 Run `npm run lint`, `npm test`, and `npm run build` in `ui/` and `openspec validate adopt-calendar-ui-style --strict`. Verify that all pass.
- [x] 5.2 Check every page in the browser at 1440, 1024, 768, and 360 px with a mouse and by keyboard, with the sidebar expanded and collapsed, long names, empty lists, and a slow connection. Verify that no page scrolls sideways, focus is always visible, and an accessibility check reports no violation.
- [ ] 5.3 Archive the change, then open the pull request.
