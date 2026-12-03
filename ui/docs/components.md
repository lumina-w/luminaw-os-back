# Components

When to use each atom and molecule. Storybook (`pnpm run storybook`) shows every component on a
light and a dark surface side by side, with the same guidance.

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

The uppercase action link is `Button` with `variant="tertiary"`. `external` opens another site
in a new tab and shows `arrow-square-out` before the text (icons always lead).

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
- `SkipLink`: first element of every page, hidden until it gets keyboard focus; then it
  shows at the top left with a down arrow and jumps to `#main-content`. `preview` shows the
  focused look in place, for documentation only.
- `VisuallyHidden`: text for screen readers only.

## Links and toggles

- `NavLink`: `bar` for site headers (uppercase, an underline grows on hover, a brand blue bar
  marks `current`); `pill` for app navigation (the current page gets a blue tint).
  `external` opens a new tab with the icon first.
- `LanguageToggle`: shows the code of the other version ("EN") and leads to it; the
  accessible name is "English, EN".
- `ThemeToggle`: sun in light, moon in dark, cross-fading; `aria-pressed` while dark. Its name
  is the state ("Dark theme").

## Tags and choice chips

- `Tag`: linked post topic. Outline blue by default, `ghost` for dense lists; fills brand blue
  on hover and on its own page (`current`). A static label is `Badge`.
- `ChoiceChip`: a form option drawn as a chip (budget, service). Radio by default,
  `type="checkbox"` for several; brand blue when chosen. Group it in a fieldset with a legend.

## Markers, lists and code

- `Marker`: decorative diamond, dot or dash in `accent`, `muted` or a status tone.
- `List`: features and plan contents with a `dash`, `diamond` or `check` marker in brand blue.
- `Code`: inline code in prose.

## Price and numeral

- `Price`: amount always with its currency code; COP without decimals, USD with up to two.
  `formatPrice()` gives the string alone.
- `Numeral`: large faint number behind a section, drawn by CSS and skipped by screen readers.

## Switch and slider

- `Switch`: a setting that applies at once (notifications, autosave). The label names the
  setting; the control reports on or off (`role="switch"`), turns brand blue when on and its
  thumb slides. Inside a form that is sent later, use `Checkbox`.
- `Slider`: a value on a range when the position matters more than the exact number (budget,
  team size, filter by amount). The filled part is brand blue; `formatValue` sets the spoken
  and shown text ("$2.0M"), `showValue` prints it after the track. Name it with a `Label` or
  `aria-label`.

## Tooltip

A short hint on hover and keyboard focus that fades in and out, stays while the pointer is on
it and closes with Escape. `kind="label"` names an icon-only button for sighted users (the
button already carries the same name, so the bubble is hidden from screen readers);
`description` (default) adds a hint to a control that has a visible name. Never put links or
actions inside; use a dropdown menu for those.

## Skeleton

Shape of content still loading: `text` (lines, the last one shorter), `block` (cards, images)
and `circle` (avatars). It breathes slowly and stays still with reduced motion. Hidden from
screen readers: the loading region sets `aria-busy`. Use `Spinner` for one action and
`PageLoader` between pages.

# Molecules

A molecule joins atoms into one small unit with a single job. A section that arranges several
molecules (navbar, footer, hero, pricing table) is an organism, not a molecule. Molecules live
in `src/components/molecules/` and in Storybook under Molecules.

## Logo

Mark plus wordmark for headers and footers. Pass the mark URL
(`@lumina-w/w-ui/brands/<brand>/icon-192.png`); `product` adds "Blog" or "OS" after a divider.

## Meta

Date, reading time and author in mono uppercase, separated by diamond markers.

## Quote

`block` inside articles, `pull` to lift a line, `statement` for manifesto lines and
testimonials, each with an optional attribution. `<em>` turns blue.

## Figure

Image with caption; ratios `1/1`, `4/5`, `16/9`, `og` (1200 x 630); `accentBar` for portraits
and featured shots.

## Code block

Snippet with a language or file label, dark in both themes, scrollable with the keyboard. The
copy button puts the code on the clipboard and turns into a check named "Copied" for two
seconds; `copyable={false}` hides it.

## Notice

Inline message in the page flow, with a 4px left bar and a tinted background: `info`
(callouts), `success` (form sent), `warning` (pending), `danger` (errors, announced), `neutral`
(legal notes). The title names a state.

## Stat

Value, label, optional note and trend. Sizes `lg` (landing headline), `md` (result grids),
`sm` (dashboard KPIs). The trend is green when it is good news, red otherwise.

## Breadcrumbs

Path from the home page to the current one, above the page title (blog posts, OS settings), in
mono uppercase with slashes. Every step is a link except the last, the current page
(`aria-current="page"`). Translate the landmark name with `label`.

## Tabs

Panels of one view (settings sections, code and preview). The brand blue bar slides under the
selected tab and the panel fades in. Arrows, Home and End move and select, skipping disabled
tabs; Tab goes into the panel. Name the set with `label`. For navigation between pages use
`NavLink`.

## Page loader

Full-screen cover on the first load and between pages. The mark breathes; on `brand` a blue bar
fills under it. It shows at once and fades out when `active` turns false; a status message
("Loading page") is announced while it is on.

| Product       | Tone     | Replaces                                                             |
| ------------- | -------- | -------------------------------------------------------------------- |
| Lúmina W page | `brand`  | `Loader.astro` and `scripts/loader.ts` (first load)                  |
| Blog W        | `brand`  | `.loader` in `NavigationTransitions.tsx` (between pages)             |
| Lúmina W OS   | `brand`  | the centered "Loading" text while the session is checked (`App.tsx`) |
| wavival.dev   | `canvas` | `#navigation-loader` in `Layout.astro` (between pages)               |

Drive `active` the same way everywhere: `internalNavigation(event)` tells whether a click
leaves for another page of the site (it skips modified clicks, new tabs, downloads, other
sites and anchors on the same page), and `pageLoaderTiming` holds the shared timings: show
after 150 ms so fast navigations never flash, keep it at least 400 ms, hide it after 6 s if the
route never changes.

## Field

Label, control, helper and error wired together: ids, `aria-describedby`, invalid and required
state. The control comes from a render function, `{(control) => <Input {...control} />}`, so it
works with Input, Textarea, Select and Slider. Every form field uses it.

## Dropdown menu

Button that opens a short list of actions (ARIA menu button): post actions, the account menu,
row actions in the OS. The trigger follows the button rules (icon first) and rotates its caret;
the list fades and slides in and out. Arrows, Home and End move, Enter runs an item, Escape
closes and returns to the button, Tab closes. Destructive items are red (`danger`) and go last.
`align="end"` opens it against the right edge. For choosing a value, use `Select`.

## Segmented filter

Two to five joined options where exactly one is on: list or grid view, all, open or closed. The
chosen segment fills brand blue. Built on native radios, so arrows move the choice and `name`
submits it. `iconOnly` keeps the label for screen readers. For more options use `Select`; for
several at once use filter chips.

## Toast

Short message about something that just happened: saved, copied, published, failed. The title
names the state. Toasts slide in at the bottom right inside `ToastRegion` (render it once,
polite announcements), pause while hovered or focused and leave after five seconds; `danger`
toasts are announced at once and stay until closed. `useToasts()` keeps the list (`show`,
`dismiss`). For messages that belong to the page flow, use `Notice`.

Everything still pending is in [roadmap.md](roadmap.md).
