# Spec Delta

## ADDED Requirements

### Requirement: finanzBuddy follows the shared anatomy with its own palette
The web UI SHALL follow the shared anatomy as the root capability `homebuddy-ui-family` requires. Its primary palette SHALL be teal `#167D68`, with the soft accent surface `#EAF5F1`; headings and emphasized values SHALL use the shared strong text color `#1E2A4A`. Active navigation, the selected row, and the current page SHALL use the accent colors, and success colors SHALL be used only for success. Every documented pair SHALL meet the thresholds of WCAG 2.2 AA.

#### Scenario: Selected and successful
- **WHEN** a user views a selected navigation entry and a success notice
- **THEN** the notice says in text that something succeeded, and the entry is marked by the accent surface and announced as the current page

#### Scenario: Contrast on the accent surface
- **WHEN** primary, dark primary, or muted text or a control border is shown on the soft accent surface
- **THEN** the text has at least 4.5:1 and the border at least 3:1

## MODIFIED Requirements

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
