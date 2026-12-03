# Components

When to use each atom. Storybook (`pnpm run storybook`) shows every atom on a light and a dark
surface side by side, with the same guidance.

## Rules for every component

- Components read semantic tokens only, so they follow the theme (`.dark`, `data-theme`) and
  the surface they sit on. Wrap a block that keeps one mode inside a page of the other (dark
  nav, footer or CTA band on a light page) in `data-surface="dark"` or `data-surface="light"`.
- Labels that describe a state name the state ("Sending", "Saved", "Live"), not the action.
- Important or selected elements use the brand blue (action color): selected filters, checked
  boxes, pressed toggles.
- Selects, checkboxes and radios are always styled by w-ui, never left to the browser, and
  anything that opens or closes (select lists, menus) fades and slides in and out.

## Buttons

Every tier carries an icon, always before the label, except `tertiary`, which never has one.

| Variant     | Use it for                                                                                  | Avoid                                      |
| ----------- | ------------------------------------------------------------------------------------------- | ------------------------------------------ |
| `primary`   | The one main action of a view or section: quote, contact, publish, sign in                  | More than one per section                  |
| `secondary` | An alternative next to a primary, or a main action that should not compete with the content | Destructive confirmations without a dialog |
| `ghost`     | Low-emphasis actions inside toolbars, cards and menus: edit, filter, cancel                 | The main call to action                    |
| `tertiary`  | Underlined blue text that closes a block or a list: view all, read more                     | Icons; actions inside forms                |

| Size      | Height | Use it for                            |
| --------- | ------ | ------------------------------------- |
| `lg`      | 50px   | Heroes, sections and forms (default)  |
| `md`      | 44px   | Cards, dialogs and dense sections     |
| `compact` | 44px   | Bars and tables, where width is tight |

States: hover, focus (ring), `disabled`, `loading` (spinner in place of the icon, `aria-busy`,
`loadingLabel` with the state in progress). With `href` the button renders a link; external
links (`target="_blank"`) get `rel="noopener noreferrer"`.

## Icon button

Actions with a universal icon and no room for text: theme, menu, share, social profiles.
`md` (44px) in bars, `lg` (50px) in heroes and footers. `label` is required and becomes the
accessible name.

- Toggle: `pressed` sets `aria-pressed`. If the name changes with the state, pass
  `pressedLabel` ("Save" to "Saved") and the name carries the state instead.
- Counter: `count` shows a number after the icon (likes, comments) and is read after the label.

## Floating button

One persistent shortcut to a channel (WhatsApp, chat), fixed bottom right by its parent stack.
Action color in every product. Never for page actions.

## Spinner

A wait of unknown length inside a control or a region. Buttons show it on their own; a
standalone spinner takes `label` to announce the status.

## Text and Heading

`Text` renders any style of the type scale (`variant`) in any tone (`tone`) on any element.
`Heading` takes the document `level` and a `variant` for the look, so the outline and the
visual scale stay independent.

| Tone                                   | Use it for                                                  |
| -------------------------------------- | ----------------------------------------------------------- |
| `primary`                              | Default copy and headings                                   |
| `secondary`                            | Supporting copy, metadata, captions                         |
| `link`                                 | Blue for interactive text and highlighted words             |
| `accent`                               | Blue for emphasis that is not interactive: indexes, figures |
| `success`, `warning`, `danger`, `info` | State messages                                              |
| `inverse`                              | Only on `bg-inverse`                                        |
| `on-action`                            | Only on the action color                                    |

Plain HTML (Astro, Django) uses the same classes: `w-text--<style>` and `w-tone--<tone>`.

## Text link

| Variant  | Use it for                                                       |
| -------- | ---------------------------------------------------------------- |
| `inline` | Links inside running text                                        |
| `list`   | Footer and navigation lists; `current` marks the page on display |

The uppercase action link is `Button` with `variant="tertiary"`.

## Eyebrow and Index

- `Eyebrow`: short label above a section title. `link` tone (blue, wavival.dev) or `muted`;
  `rule` adds the short line of Lúmina W and Blog W.
- `Index`: two-digit position in a numbered list or process (`01`). Tones `accent`, `link`,
  `muted`.

## Chips, badges and status

| Atom          | Use it for                                                                    |
| ------------- | ----------------------------------------------------------------------------- |
| `Chip`        | Tags, tools and technologies. Not interactive. Optional `count`               |
| `FilterChip`  | Filters that switch on and off (`selected`, exposed as aria-pressed)          |
| `Badge`       | A property of an item: new, featured, category (`solid`, `outline`, `subtle`) |
| `StatusBadge` | The state of a record or product: live, coming soon, published, rejected      |
| `StatusDot`   | Compact state next to a name, in lists and menus                              |

Status tones: `success`, `info`, `warning`, `danger`, `neutral`.

## Divider

`default` between rows, `strong` to open a section (wavival.dev's ink rule). With children it
renders a labelled separator ("Or").

## Form controls

Label above, control, then helper or error text below. Connect them with `htmlFor`/`id` and
`aria-describedby`.

| Atom                      | Use it for                                                                        |
| ------------------------- | --------------------------------------------------------------------------------- |
| `Label`                   | Every control. `required` adds the asterisk; `optionalText` marks optional fields |
| `Input`                   | Single-line text (48px)                                                           |
| `Textarea`                | Long answers (160px minimum, vertical resize)                                     |
| `Select`                  | One choice among more than five options                                           |
| `Checkbox`                | Independent yes or no choices, and consent                                        |
| `Radio`                   | One choice among two to five visible options, inside a `fieldset`                 |
| `HelperText`, `ErrorText` | Guidance below the control; the error is announced (`role="alert"`)               |

States: default, hover, focus (blue border plus focus ring), `invalid` (red border; inputs also
turn red on `:user-invalid`), `disabled`, read only.

`Select` is a styled list (ARIA select-only combobox), not the native picker: it opens with a
fade and slide, rotates its caret, marks the selected option with a check, skips disabled
options and works with arrows, Home, End, Enter, Space, Escape and Tab. `name` submits the
value through a hidden input. Checkboxes and radios draw their own box and circle in the brand
blue; the check and the dot scale in.

## Avatar

A person: author, commenter, signed-in user. Always round. Sizes `sm` 28px, `md` 40px, `lg`
56px, `xl` 104px. Photo with `src`, otherwise initials on the brand tint.

## Utilities

- `ProgressBar`: reading progress and page loading, 2px brand-blue bar.
- `Kbd`: keyboard shortcuts in hints and search.
- `SkipLink`: first element of every page, hidden until it gets keyboard focus.
- `VisuallyHidden`: text for screen readers only.
