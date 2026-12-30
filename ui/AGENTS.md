# UI implementation instructions

These instructions apply to every task that creates or materially changes files under `ui/`.

## Required design-system workflow

1. Before editing, read [`DESIGN_SYSTEM.md`](./DESIGN_SYSTEM.md), part 1 of [calendarBuddy's reference](https://github.com/RtCryo/calendarBuddy/blob/main/ui/DESIGN_SYSTEM.md#part-1-shared-foundations), which it builds on, and the applicable UI capability spec under `../openspec/specs/`.
2. Treat these references and the `ui-design-system` capability as the UI contract. calendarBuddy's reference defines what all products share; `DESIGN_SYSTEM.md` defines finanzBuddy's palette, its deviations, and the patterns it owns (data tables, numbered pagination, side panel, drop zone). Do not describe a shared pattern again here. Reuse its semantic tokens, component anatomy, content conventions, and responsive patterns; do not introduce undocumented colors, spacing, or component variants.
3. If the screen genuinely needs a pattern not covered by them, document the pattern, rationale, accessibility/contrast result, and responsive behavior in `DESIGN_SYSTEM.md` in the same change.
4. Preserve feature behavior, routes, API contracts, financial formatting, and existing accessible names unless the task explicitly changes them.

## Required conformance checks

- Check 1440, 1024, 768, and 360 px, with the sidebar expanded and collapsed. Keep wide tables and panels in intentional contained scrolling regions; do not introduce page-level horizontal overflow.
- Keep controls keyboard-operable with visible focus, accessible names, and clear disabled/validation states. Never communicate status or transaction meaning by color alone.
- Check text and essential control/state contrast against WCAG 2.2 AA tokens/pairs, and respect `prefers-reduced-motion`.
- Run the relevant UI tests and `npm run build` from `ui/`; run `npm run lint` for broad or shared UI changes. Report any check that could not be run.
- When changing a shared foundation or pattern, update the implementation and `DESIGN_SYSTEM.md` together.
