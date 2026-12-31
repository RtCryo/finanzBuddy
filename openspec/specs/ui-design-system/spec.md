# UI Design System Specification

## Purpose

Defines one coherent visual and interaction language for the finanzBuddy web interface. It gives existing screens and future UI work a complete, accessible, and maintainable reference for tokens, shared components, layout, and user-facing states.

## Requirements

### Requirement: The web UI has one canonical design-system reference
The system SHALL maintain a design-system reference that is canonical for finanzBuddy. It SHALL link to calendarBuddy's reference for the shared anatomy and SHALL NOT describe it again. It SHALL itself define finanzBuddy's palette, every deviation from the shared anatomy with its rationale, content conventions for financial values, and the patterns that finanzBuddy owns for all products: data tables, numbered pagination, the side panel for details, and the file drop zone. The reference SHALL distinguish common reusable patterns from screen-specific composition and SHALL be updated when an approved shared pattern changes.

#### Scenario: A contributor plans a new UI screen
- **WHEN** a contributor plans a new screen or a material visual change to an existing screen
- **THEN** the applicable tokens, components, layout patterns, states, and accessibility rules are discoverable from this reference and the shared one it links to

#### Scenario: A shared design pattern changes
- **WHEN** an approved token, shared component, or shared interaction pattern changes
- **THEN** its canonical reference and implemented UI remain aligned, with obsolete guidance removed or marked as replaced

#### Scenario: Another product needs a data table
- **WHEN** a contributor to voiceBuddy looks up header, row, and cell treatment, sizes, and narrow behavior of a data table
- **THEN** finanzBuddy's reference defines them

### Requirement: Current and future screens conform to shared visual foundations
All web UI screens and reusable components SHALL use the canonical color, typography, spacing, sizing, borders, radii, elevation, iconography, and motion foundations. Semantic colors SHALL communicate meaning consistently; status, validation, and transaction meaning SHALL remain available in text or accessible names and SHALL NOT depend on color alone. Screen-specific exceptions SHALL be documented with their rationale in the canonical reference.

#### Scenario: A new component uses visual tokens
- **WHEN** a new reusable UI component is introduced
- **THEN** its visual properties use the applicable named design tokens and shared patterns rather than introducing undocumented one-off values

#### Scenario: A user encounters a semantic state
- **WHEN** the UI presents success, information, warning, error, pending, processed, failed, positive amount, negative amount, or neutral amount information
- **THEN** the corresponding visual treatment is consistent with the semantic palette and its meaning remains understandable without color perception

#### Scenario: An approved exception is needed
- **WHEN** a screen requires a visual treatment not covered by an existing token or pattern
- **THEN** the exception and rationale are added to the canonical reference so later work can reuse or deliberately replace it

### Requirement: Shared interface elements have defined anatomy and states
The design system, which consists of the shared reference and finanzBuddy's own, SHALL define the appearance, hierarchy, sizing, content, and relevant interaction states for the shared application shell and navigation; authentication layout; page and section headings; surfaces and metric cards; primary, secondary, and icon-only buttons; text fields and selectors; success and error notices; status and category indicators; document and transaction tables; pagination; empty, loading, processing, and failure states; and transaction detail panels. Components SHALL communicate disabled, focused, hovered, selected, and validation states wherever those states apply.

#### Scenario: A page uses a shared component
- **WHEN** an existing or new page presents an element covered by the shared component inventory
- **THEN** the page uses the documented anatomy and interaction states consistently with other pages

#### Scenario: A component enters an interaction state
- **WHEN** a user focuses, hovers, selects, submits, or cannot activate an applicable component
- **THEN** the state is visibly communicated, keyboard focus remains discernible, and the control's accessible name and role remain available

#### Scenario: Data is loading, unavailable, empty, or failed
- **WHEN** a page or component has a loading, empty, processing, unavailable, or error condition
- **THEN** it uses the corresponding documented state pattern and communicates the current condition without presenting missing data as a successful zero or blank result

### Requirement: Layout patterns remain usable across viewport sizes
The design system SHALL define responsive behavior for the authenticated workspace shell, authentication layout, page content, forms, cards, tables, filters, and panels. At narrow viewport sizes, content SHALL reflow or use an intentional contained scrolling region; it SHALL NOT cause unintended horizontal overflow of the page. Essential controls and information SHALL remain available without relying on hover.

#### Scenario: A workspace page is viewed on a narrow viewport
- **WHEN** an authenticated user views a workspace page at a narrow viewport width
- **THEN** navigation, profile actions, page content, forms, and cards adapt to the available width and remain operable without page-level horizontal overflow

#### Scenario: A wide data table does not fit its viewport
- **WHEN** a data table has more columns than fit the current viewport
- **THEN** the table remains readable in its documented contained scrolling or reflow pattern while the surrounding page remains within the viewport

#### Scenario: A user opens a detail panel on a small screen
- **WHEN** a user opens a transaction detail panel at a narrow viewport width
- **THEN** the panel adapts to the viewport and keeps its content, close action, and applicable footer actions accessible

### Requirement: Design-system patterns meet accessibility and content standards
Shared patterns SHALL support keyboard operation, visible focus, semantic structure, and accessible names for controls whose purpose is not expressed by visible text. Text and meaningful controls SHALL meet WCAG 2.2 AA contrast requirements, including at least 4.5:1 for normal text and 3:1 for large text and essential non-text visual information. Motion SHALL respect reduced-motion preferences. User-facing copy SHALL use concise, consistent English labels and sentence case; data values SHALL follow the existing financial formatting conventions.

#### Scenario: A user operates the interface by keyboard
- **WHEN** a user navigates or activates shared UI controls using a keyboard
- **THEN** all applicable controls can be reached and operated in a logical order with a visible focus indicator and without a pointer-only interaction

#### Scenario: A user views text, controls, and status indicators
- **WHEN** the interface is rendered using a documented theme token or semantic state
- **THEN** text and essential control/state boundaries meet the documented WCAG 2.2 AA contrast thresholds and state meaning is not communicated by color alone

#### Scenario: A user prefers reduced motion
- **WHEN** the operating system or browser indicates a reduced-motion preference
- **THEN** non-essential transitions and animations are removed or reduced without hiding state changes

#### Scenario: A user encounters a control or financial value
- **WHEN** the UI labels a shared action, status, date, amount, currency, or unavailable value
- **THEN** it follows the documented English copy and financial-value conventions consistently across applicable screens

### Requirement: New UI work follows the design system
Every new or materially updated web UI screen or component SHALL be designed against the canonical design-system reference. New shared patterns SHALL be added to the documented component inventory as part of their introduction; feature work SHALL NOT create a competing visual language. Changes to visual foundations SHALL be reviewed against the conformance and accessibility rules.

#### Scenario: A feature adds a new screen or component
- **WHEN** a feature change introduces a new or materially updated UI screen or component
- **THEN** its implementation follows applicable design-system tokens and patterns and its verification covers the relevant layout and interaction states

#### Scenario: A feature needs a reusable pattern not yet defined
- **WHEN** a feature cannot be expressed with the documented component inventory
- **THEN** the new pattern is described in the design-system reference and verified for accessibility and responsive behavior as part of that feature

#### Scenario: A visual change is reviewed
- **WHEN** a change modifies shared visual foundations or applies them to an existing screen
- **THEN** review confirms token consistency, semantic states, narrow and wide layouts, keyboard focus, and reduced-motion behavior where applicable

### Requirement: finanzBuddy follows the shared anatomy with its own palette
The web UI SHALL follow the shared anatomy as the root capability `homebuddy-ui-family` requires. Its primary palette SHALL be teal `#167D68`, with the soft accent surface `#EAF5F1`; headings and emphasized values SHALL use the shared strong text color `#1E2A4A`. Active navigation, the selected row, and the current page SHALL use the accent colors, and success colors SHALL be used only for success. Every documented pair SHALL meet the thresholds of WCAG 2.2 AA.

#### Scenario: Selected and successful
- **WHEN** a user views a selected navigation entry and a success notice
- **THEN** the notice says in text that something succeeded, and the entry is marked by the accent surface and announced as the current page

#### Scenario: Contrast on the accent surface
- **WHEN** primary, dark primary, or muted text or a control border is shown on the soft accent surface
- **THEN** the text has at least 4.5:1 and the border at least 3:1

## Related implementation and history

- Documentation: [UI foundations map](../../../docs/README.md#subsystem-map), [UI design system](../../../ui/DESIGN_SYSTEM.md), [UI README](../../../ui/README.md)
- Implementation: [`ui/src/index.css`](../../../ui/src/index.css), [`ui/src/components/`](../../../ui/src/components/)
- History: [Establish UI design system](../../changes/archive/2026-10-21-establish-ui-design-system/), [shared homeBuddy style](../../changes/archive/2026-12-30-adopt-calendar-ui-style/)
