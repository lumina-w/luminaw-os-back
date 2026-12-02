# Component contracts

All components are Django partials. Callers pass explicit values through `{% include %}`; components do not rely on hidden global variables.

## Atoms

| Component | Purpose and parameters | Variants and states | Example and accessibility |
|---|---|---|---|
| `atoms/button.html` | Text-only action control. `label`, `variant`, `type`, `disabled`, `loading`. | `primary`, `secondary`; default, hover, focus, disabled, loading. | `{% include "atoms/button.html" with label="Save" variant="primary" %}`. Native button, 40px target, visible focus. Loading uses `aria-busy` and no icon. |
| `atoms/icon-button.html` | Compact single-action control. `label`, `icon`, `type`, `disabled`. | Default, hover, focus, disabled. | `{% include "atoms/icon-button.html" with label="Open settings" icon="⚙" %}`. Label is mandatory because the icon is not text. |
| `atoms/link.html` | Internal or external navigation. `href`, `label`, `external`. | Internal/external, hover, focus. | `{% include "atoms/link.html" with href=url label="Documentation" %}`. Underline communicates link independently of color; external indicator has accessible text. |
| `atoms/field.html` | Label plus text, email, URL, date, select, or textarea input. `id`, `name`, `label`, `type`, `value`, `required`, `help`, `error`, `options`. | Default, focus, disabled, error, required. | `{% include "atoms/field.html" with id="email" name="email" label="Email" type="email" %}`. Label association and help/error IDs are automatic. |
| Checkbox | Boolean consent or selection with native input. | Unchecked, checked, focus, disabled. | Native checkbox with adjacent visible text. Use a unique label for each checkbox. |
| `atoms/text.html` | Title, body, label, or help text. `role`, `content`. | `title`, `body`, `label`, `help`. | `{% include "atoms/text.html" with role="help" content="Supporting guidance." %}`. Use one `h1` per page and never use visual styling to replace semantic heading order. |
| `atoms/status-badge.html` | Concise state label. `label`, `tone`. | `success`, `info`, `error`, `neutral`. | `{% include "atoms/status-badge.html" with label="Active" tone="success" %}`. State is written in text, not expressed through color alone. |

## Molecules

| Component | Purpose and parameters | Variants and states | Example and accessibility |
|---|---|---|---|
| Field group | `atoms/field.html` combines label, input, help, and error. | Required, error, disabled. | Used in the opportunity form. Error text is associated by `aria-describedby`. |
| `molecules/search-filter.html` | Client-side list query. No parameters. | Default, focus, no-results. | Included above record lists. The search label is visually hidden but available to screen readers. |
| `molecules/page-header.html` | Page context and optional action. `eyebrow`, `title`, `description`, `action_href`, `action_label`. | With/without action; responsive stack. | Used by every reference page. Action remains a link when it navigates. |
| `molecules/resource-row.html` | Client table row. `item` with name, contact, status, tone. | Default, filtered out. | Used by `record-list.html`. The row action includes the client name for assistive technology. |
| `molecules/summary-card.html` | Compact metric. `label`, `value`, `detail`. | Default. | Used in TerraCore detail. Text hierarchy is maintained without relying on color. |
| `molecules/alert.html` | Confirmation or error message. `tone`, `title`, `message`. | Informative and error. | Error uses `role="alert"`; confirmation uses `role="status"`. |
| Empty and no-results messages | Plain bordered blocks in the catalog/list pattern. | Empty, filtered-empty. | Use concise next-step text; do not hide the list heading. |

## Organisms

| Component | Purpose and parameters | Variants and states | Example and accessibility |
|---|---|---|---|
| `organisms/sidebar.html` | Adaptive primary navigation. `items`. | Desktop visible, mobile toggled. | Provided by `layouts/panel.html`. The nav has an accessible name and mobile control has `aria-label`. |
| `organisms/record-list.html` | Client records with search and row actions. `clients`. | Populated, empty, filtered-empty. | Used in TerraCore. Native table semantics and horizontal scrolling are retained on mobile. |
| `pages/opportunity-form.html` | Persistent opportunity workflow backed by `OpportunityForm`. | Default, server validation errors, saved confirmation. | Product or service interest, stage, next action, and date are validated before persistence. Field labels and error text remain associated. |
| Detail sections | TerraCore detail is composed from header, cards, links, and record list. | Status and responsive layout. | `pages/terracore-detail.html` is the reference composition. |
| `organisms/follow-up-agenda.html` | Time-ordered follow-up items. | Default. | Uses an ordered list to convey sequence. |
| `organisms/process-guide.html` | Four-stage process guide. | Default. | Uses ordered list semantics and visible stage numbers. |

## Templates

| Template | Purpose |
|---|---|
| `layouts/base.html` | Document base, static assets, and skip link. |
| `layouts/panel.html` | Shared dashboard, listing, detail, and form shell. |
| `registration/login.html` | Public session sign-in page. It is the only public application page. |
| Dashboard/listing/detail/form | The panel shell supports persistent dashboard, listing, detail, and form compositions. The TerraCore detail and opportunity form are the reference screens. |

## Brand asset

The official Lúmina W logo is rendered from `https://www.luminaw.co/brand/logo.webp` in the sign-in page and authenticated panel, and the same WebP is declared as the favicon. Informative instances use `alt="Lúmina W"`; the duplicate mark next to the named sidebar home link is decorative and has empty alternative text.
