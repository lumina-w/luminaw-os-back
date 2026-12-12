# Design tokens and interface decisions

## Source of truth

Semantic color values are declared once in `os_ui/static/os_ui/css/input.css` as CSS custom properties and mapped in `tailwind.config.js`. Components consume semantic Tailwind utilities rather than raw hexadecimal values.

| Token | Exact value | Primary use | Verified contrast combination |
|---|---:|---|---|
| `brand-blue` | `#407bff` | Link underlines, focus, TerraCore identification, informative accents | On white: 3.82:1; on `ink`: 4.32:1. It is restricted to non-text UI indicators because it does not meet 4.5:1 for normal text. |
| `ink` | `#1b1f28` | Navigation, dark surfaces, primary button text | On `action`: 8.14:1, suitable for normal text. On white: 16.49:1. |
| `tint` | `#dee9ff` | Tinted surfaces and details over dark surfaces | `ink` on `tint`: 13.51:1. |
| `action` | `#f5a623` | Primary button background and highlighted borders | `ink` on `action`: 8.14:1. |
| `action-hover` | `#d9881a` | Primary button hover background | `ink` on `action-hover`: 5.88:1. |
| `amber-ink` | `#8a5a06` | Amber text and icons on light surfaces | On white: 5.92:1. |

Blue on white is not used as small text. Links use `ink` text with a `brand-blue` underline, so they retain brand recognition while their text contrast is 16.49:1. Focus is also communicated by the non-color ring shape.

## Typography

- Family: `Inter`, with system sans-serif fallbacks.
- Scale: 12px help text, 14px labels/body controls, 16px body, 20px section heading, 24px page heading on small screens, 30px page heading from medium screens.
- Headings use bold weight; labels and actions use medium or semibold weight. Body text uses normal weight.

## Space, shape, and borders

- Spacing follows the Tailwind 4px scale. Controls have a 40px minimum target height.
- Radii: 6px (`ui-sm`) for fields and inline focus targets, 10px (`ui-md`) for controls, 14px (`ui-lg`) for cards.
- Default boundaries use `slate-200`; emphasized actions use the exact `action` token.
- Cards have a white surface, thin boundary, and restrained shadow.

## Responsive behavior

- The panel navigation is a fixed-width dark sidebar at `md` and above; below `md`, a labeled icon button toggles it.
- Headers and action groups stack before `sm`; data tables retain horizontal scroll rather than compressing semantic columns.
- Form fields use one column on small screens and two columns from `md`.

## Keyboard and state rules

- Every focusable control exposes a 2px `brand-blue` focus ring with a 2px offset.
- Disabled controls lower opacity, change the pointer behavior, and preserve readable contrast.
- Required-field errors use `aria-invalid`, an associated error message, and a visible red boundary. Color is not the only indicator because error text is present.
- Loading buttons retain their visible label, use `aria-busy`, and do not add an icon.
