# Components

When to use each atom and molecule. Storybook (`pnpm run storybook`) shows every component on a
light and a dark surface side by side, with the same guidance.

## Contents

<!-- toc -->

- [Rules for every component](#rules-for-every-component)
- [Buttons](#buttons)
  - [Tone](#tone)
- [Icon button](#icon-button)
- [Floating button](#floating-button)
- [Spinner](#spinner)
- [Text and Heading](#text-and-heading)
- [Text link](#text-link)
- [Eyebrow and Index](#eyebrow-and-index)
- [Chips, badges and status](#chips-badges-and-status)
- [Divider](#divider)
- [Form controls](#form-controls)
- [Avatar](#avatar)
- [Utilities](#utilities)
- [Links and toggles](#links-and-toggles)
- [Tags and choice chips](#tags-and-choice-chips)
- [Markers, lists and code](#markers-lists-and-code)
- [Price and numeral](#price-and-numeral)
- [Switch and slider](#switch-and-slider)
- [Tooltip](#tooltip)
- [Skeleton](#skeleton)
- [Logo](#logo)
- [Meta](#meta)
- [Quote](#quote)
- [Figure](#figure)
- [Code block](#code-block)
- [Notice](#notice)
- [Stat](#stat)
- [Stepper](#stepper)
- [Breadcrumbs](#breadcrumbs)
- [Tabs](#tabs)
- [Page loader](#page-loader)
- [Field](#field)
- [Dropdown menu](#dropdown-menu)
- [Segmented filter](#segmented-filter)
- [Toast](#toast)
- [Date input](#date-input)
- [Search field](#search-field)
- [Disclosure and accordion](#disclosure-and-accordion)
- [Section header and page intro](#section-header-and-page-intro)
- [Social links](#social-links)
- [Chip list and filter bar](#chip-list-and-filter-bar)
- [Card, row and empty state](#card-row-and-empty-state)
- [Byline](#byline)
- [Dialog and pagination](#dialog-and-pagination)
- [Floating actions and upload](#floating-actions-and-upload)
- [Project brief and bento](#project-brief-and-bento)
- [Marquee](#marquee)
- [Cookie consent](#cookie-consent)
- [Responsive tabs and data state](#responsive-tabs-and-data-state)
- [Action bar, money and tag input](#action-bar-money-and-tag-input)
- [Composer and approval item](#composer-and-approval-item)
- [Share actions](#share-actions)
- [Navbar](#navbar)
- [Module search](#module-search)
- [Authentication](#authentication)
- [Data and workflow](#data-and-workflow)
- [Publishing](#publishing)
- [Marketing sites](#marketing-sites)
- [Templates](#templates)

<!-- tocstop -->

## Rules for every component

- In consuming products, compose with existing w-ui components; do not create product-specific
  components with custom styles. If a pattern is missing, add it as a reusable w-ui component
  using shared tokens and styles.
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

Every button label starts with the verb of its action, in one form per language, with no
variations: the infinitive in Spanish ("Guardar", "Agregar", "Restablecer", "Pedir ayuda") and
the imperative in English ("Save", "Add", "Reset", "Ask for help"). Never a conjugated or
pronominal form ("Guarda", "Restablécela"), a question or a noun alone. Loading and state labels
keep naming the state on display ("Guardando", "Saved").

| Variant     | Use it for                                                                                  | Avoid                                      |
| ----------- | ------------------------------------------------------------------------------------------- | ------------------------------------------ |
| `primary`   | The one main action of a view or section: quote, contact, publish, sign in                  | More than one per section                  |
| `secondary` | An alternative next to a primary, or a main action that should not compete with the content | Destructive confirmations without a dialog |
| `ghost`     | Low-emphasis actions inside toolbars, cards and menus: edit, filter, cancel                 | The main call to action                    |
| `tertiary`  | Underlined blue text that closes a block or a list: view all, read more                     | Icons; actions inside forms                |
| `skip`      | Keyboard shortcut to the main content, revealed on focus                                    | General page actions                       |

| Size      | Height | Use it for                            |
| --------- | ------ | ------------------------------------- |
| `lg`      | 50px   | Heroes, sections and forms (default)  |
| `md`      | 44px   | Cards, dialogs and dense sections     |
| `compact` | 44px   | Bars and tables, where width is tight |

### Tone

`tone` is independent of the tier and marks what the action does, not how loud it is.

| Tone      | Use it for                                                                              | Avoid                                                                          |
| --------- | --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| `default` | Every action that creates, saves, navigates or opens                                    |                                                                                |
| `danger`  | Actions that destroy or take away: delete a record, revoke an invitation, remove access | Cancel, close or undo (they lose nothing); more than one danger action per row |

- `primary` + `danger` fills with `action-danger` (the same red in both themes) and white text. Use
  it only as the confirm button of a `ConfirmDialog`, never as the first click.
- `secondary` and `ghost` + `danger` color their text and border with `status-danger` and tint
  with `status-danger-subtle` on hover. Use `ghost` for the row or card action that opens the
  confirmation (`<Button variant="ghost" size="compact" tone="danger" icon="trash">Delete</Button>`).
- A delete carries the `trash` icon; revoke or remove access keeps the icon of its object.
- `tertiary` has no danger tone (the prop is typed out).
- A destructive action is always confirmed: the trigger opens a `ConfirmDialog` with
  `tone="danger"`, which names what will be lost.

Order: buttons side by side always sit by variant from right to left: `primary` on the right,
then `secondary`, `ghost` and `tertiary` on the left. Write them in that visual order, lowest
first, so the source follows the screen. In a form every button sits on the right in that
order, and when the row wraps the `primary` keeps the top line (`flex-wrap: wrap-reverse`).
Stacked in a column, the `primary` goes on top: groups that stack on phones (`Hero`,
`ContactBand`) reverse the column for it. Components that build
their own buttons (`ActionBar`, `ApprovalItem`, `Dialog`, `CookieConsent`) already place them.

States: hover, focus (ring), `disabled`, `loading` (`aria-busy`, `loadingLabel` with the state
in progress). Loading replaces the icon with a spinner; tertiary instead animates its underline
from left to right and never displays an icon. With `href` the button renders a link; external
links (`target="_blank"`) get `rel="noopener noreferrer"`.

## Icon button

Actions with a universal icon and no room for text: theme, menu, share, social profiles.
`md` (44px) in bars, `lg` (50px) in heroes and footers. `label` is required and becomes the
accessible name.

- Toggle: `pressed` sets `aria-pressed`. If the name changes with the state, pass
  `pressedLabel` ("Save" to "Saved") and the name carries the state instead.
- Counter: `count` shows a number after the icon (likes, comments) and is read after the label.

## Floating button

One persistent link to a destination or back to the top of the page, fixed bottom right by its
parent stack. `primary` uses the action color; `secondary` is used for back to top. Set `target`
for every use to choose where the destination opens. The page controls when the back-to-top
shortcut appears after scrolling.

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
- `Index`: two-digit position in a numbered list or process (`01`). Tones `accent` and `muted`.

## Chips, badges and status

| Atom          | Use it for                                                                    |
| ------------- | ----------------------------------------------------------------------------- |
| `Chip`        | Tags, tools and technologies. Not interactive. Optional `count`               |
| `FilterChip`  | Filters that switch on and off (`selected`, exposed as aria-pressed)          |
| `Badge`       | A property of an item: new, featured, category (`solid`, `outline`, `subtle`) |
| `StatusBadge` | The state of a record or product: live, coming soon, published, rejected      |
| `StatusDot`   | Compact state next to a name, in lists and menus                              |

`Chip` renders its default static style unless another component is used; it accepts native
`<span>` attributes. Use `FilterChip` for interactive filters.

Status tones: `success`, `info`, `warning`, `danger`, `neutral`. `StatusBadge` and `StatusDot`
default to `success`; set `neutral` explicitly for a neutral state.
Both badges accept native `<span>` attributes, including `aria-*` and `data-*`. The status dot
is decorative; communicate the state in the visible text, not by color alone.

## Divider

`default` between rows, `strong` to open a section (wavival.dev's ink rule). With children it
renders visible text between decorative rules ("Or").

## Form controls

Label above, control, then helper or error text below. Connect them with `htmlFor`/`id` and
`aria-describedby`.

`PasswordInput` is an Input for passwords with a reveal button (`revealLabel`, pressed while the
password shows): an eye to show it and a crossed eye to hide it, cross-faded; its icon keeps the icon blue
(`--w-color-action-primary`), like every icon outside a button.

| Atom                      | Use it for                                                                        |
| ------------------------- | --------------------------------------------------------------------------------- |
| `Label`                   | Every control. `required` adds the asterisk; `optionalText` marks optional fields |
| `Input`                   | Single-line text (48px desktop, 52px mobile; 12rem minimum width)                 |
| `Textarea`                | Long answers (same minimum as Input; grows with content)                          |
| `Select`                  | One choice among more than five options (same minimum as Input)                   |
| `Checkbox`                | Independent yes or no choices, and consent                                        |
| `Radio`                   | One choice among two to five visible options, inside a `fieldset`                 |
| `HelperText`, `ErrorText` | Guidance below the control; the error is announced (`role="alert"`)               |

States: default, hover, focus (blue border plus focus ring), `invalid` (red border; inputs also
turn red on `:user-invalid`) and `disabled`.

Single-line fields keep their text on one line and share a minimum width. `Textarea` wraps and
grows vertically as text is entered. Its empty height is the responsive minimum above; helper
and error messages sit outside the field and do not change its size. Checkbox, radio, switch,
choice chip and slider targets are at least 44px on desktop and 48px on mobile.

`Select` is a styled list (ARIA select-only combobox), not the native picker: it opens with a fade
and slide, rotates its caret, marks the selected option with a check, skips disabled options and
works with arrows, Home, End, Enter, Space, Escape and Tab. `name` submits the value through a
hidden input. Pass localized `emptyText` for when no option can be selected. When all options are
disabled, the open menu shows that text; invalid fields show `ErrorText` below the control.

Checkboxes and radios draw their own box and circle in the brand blue; the check and the dot scale
in.

`Input`, `Textarea`, `Select` and `Slider` need an accessible name: associate a visible `Label`
using `id` and `htmlFor`, or provide `aria-label` or `aria-labelledby`. A placeholder is not a
label. `Checkbox`, `Radio`, `Switch` and `ChoiceChip` take their visible label in `children`;
group related choices with a fieldset and legend. Set `required` on mandatory controls and
connect guidance or errors with `aria-describedby`. `Select` exposes `required` to assistive
technology, but its value must also be validated on form submission.

Accessible names and content come from props: `IconButton`, `FloatingButton`, `ThemeToggle` and
`ProgressBar` require `label`; `LanguageToggle` requires `code`, `language` and `lang`. An
informative `Icon` needs `label`; omit it for a decorative icon. Links need an `href` and meaningful
children, and `Heading` needs the level appropriate to the page. `Spinner` takes a label when it is
responsible for announcing loading; decorative markers and skeletons are hidden from assistive
technology.

These component contracts do not guarantee page-level SEO or accessibility, which also depend on the
content and context in which they are used.

## Avatar

A person: author, commenter, signed-in user. Always round. Sizes `sm` 28px, `md` 40px, `lg`
56px, `xl` 104px. Photo with `src`, otherwise initials on the brand tint. Photos require an
`alt` prop; use descriptive text for an informative photo or `alt=""` when decorative. Without
a photo, `name` is required and provides both the initials and accessible name.
Photos load lazily and asynchronously by default, with intrinsic dimensions to prevent layout
shift; set `loading="eager"` for an above-the-fold image that needs priority.

`AvatarUpload` is the avatar of a person changing their own photo: a round button on the surface
colour (bordered, so it reads on any photo or initials) with the `upload-simple` icon sits on the avatar's lower edge and opens the file selector. Name the
button with `uploadLabel`; the caller uploads and validates, and sets `busy` meanwhile. Files
that do not match `accept` (MIME types or extensions) never reach `onFiles`: they go to
`onReject`, for a danger toast. The server still checks the content. Use it
with `size="xl"` in profile editors instead of a `FileUpload`.

## Utilities

- `ProgressBar`: reading progress and page loading, 2px brand-blue bar.
- `Kbd`: keyboard shortcuts in hints and search.
- `VisuallyHidden`: text for screen readers only.

## Links and toggles

- `NavLink`: `bar` for site headers (uppercase, an underline grows on hover, a brand blue bar
  marks `current`); `pill` for app navigation (the current page gets a blue tint).
  `external` opens a new tab with the icon first.
  `badge` shows a short state after the label ("Planned"). `disabled` with its
  `disabledReason` keeps the link focusable, drops the destination and explains why in a tooltip.
  `Sidebar` items accept both, so an app can show sections that are not built yet.
- `Sidebar`: an optional ungrouped `home` item sits above the groups. Expanded, each group
  folds in place and only one is open (the first by default); collapsed, the rail shows every
  icon with its name in a tooltip on the right.
- `LanguageToggle`: shows the code of the other version ("EN") and leads to it; the
  accessible name is "English, EN".
- `ThemeToggle`: moon in light, sun in dark, cross-fading; `aria-pressed` while dark. Pass its
  localized accessible name through `label`.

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
actions inside; use a dropdown menu for those. Near a viewport edge the bubble slides inward and
keeps 8px of margin, so it is never cut off and never widens the page, even while hidden.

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

## Stepper

Position in a flow split into steps (password reset, onboarding): numbered steps in one row
with `Index`, the current one marked with `aria-current="step"`, over a `ProgressBar` named by
`progressLabel` ("Step 1 of 2"). Steps done and the current one are brand blue, the ones ahead
muted. It only shows where the person is: the flow moves between steps, never the stepper.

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
works with Input, PasswordInput, Textarea, Select and Slider. Every form field uses it. Give every
text field a `placeholder`, an example of what to type ("name@luminaw.co", "123456"), never the label
again; Field hands it to the control.

## Dropdown menu

Button that opens a short list of actions (ARIA menu button): post actions, the account menu, row
actions in the OS. The trigger follows the button rules (icon first) and rotates its caret; the list
fades and slides in and out. Arrows, Home and End move, Enter runs an item, Escape closes and
returns to the button, Tab closes. Destructive items are red (`danger`) and go last. `align="end"`
opens it against the right edge. For choosing a value, use `Select`. `iconOnly` turns the trigger
into an `IconButton` named by `label` (the navbar account menu).

With `identity` the trigger is the signed-in person (avatar, name, detail and caret) instead.

## Segmented filter

Two to five joined options where exactly one is on: list or grid view, all, open or closed. The
chosen segment fills brand blue. Built on native radios, so arrows move the choice and `name`
submits it. `iconOnly` keeps the label for screen readers. For more options use `Select`; for
several at once use filter chips.

## Toast

Short message about something that just happened: saved, copied, published, failed. The title names
the state. Toasts slide in at the bottom right inside `ToastRegion` (render it once, polite
announcements), pause while hovered or focused and leave after five seconds; `danger` toasts are
announced at once and stay until closed. `useToasts()` keeps the list (`show`, `dismiss`).
`placement="top-end"` moves the stack to the top right. While a modal `Dialog` is open, the region
renders inside it, so toasts stay above the backdrop and can be closed.

For messages that belong to the page flow, use `Notice`.

Disabled controls require `disabledReason`, which explains why the action is unavailable.
The reason appears in a tooltip and contributes to the accessible description. Disabled buttons,
icon buttons and filter chips remain keyboard focusable while blocking activation; native form
controls retain their disabled behavior and their tooltip wrapper can receive keyboard focus.
For an IconButton wrapped in a label Tooltip, the disabled reason replaces the visible label bubble.

## Date input

`DateInput` is the date field: never `<Input type="date">`, whose picker is the browser's own and
cannot take the brand. The trigger reads like an input with the chosen date (formatted with
`locale`, `dateStyle: 'medium'`) and a `calendar-blank` icon in the icon blue. It opens a calendar
below it that fades and slides: the month title between previous and next buttons, weekday headers
and six weeks. Today has a blue outline, the chosen day is filled blue, days outside `min` and `max`
are dimmed and cannot be chosen. Below 640px the calendar takes the field's width and its days
share it.

Keys: arrows move a day or a week, Page Up and Page Down a month, Home and End to the start and end
of the week, Enter or Space choose, Escape closes and returns focus to the trigger. The value is
`YYYY-MM-DD` (`onValueChange`), `name` submits it through a hidden input, and it takes the `Field`
control props like `Select`. Pass translated `labels` (`open`, `previousMonth`, `nextMonth`) and
`weekStartsOn` (1, Monday, by default).

```tsx
<Field label="Due date" placeholder="Choose a date">
  {(control) => (
    <DateInput
      {...control}
      locale="es-CO"
      labels={{ open: 'Elegir fecha', previousMonth: 'Mes anterior', nextMonth: 'Mes siguiente' }}
      value={due}
      onValueChange={setDue}
    />
  )}
</Field>
```

## Search field

Search input (`type="search"`) with a leading magnifying glass, optional keyboard shortcut hint
(`Kbd`) while empty, and a clear button (`x`) when there is text. Pressing Escape clears a
non-empty field; Enter runs `onSearch` when provided. Works standalone with `aria-label` or
wired inside `Field`.

## Disclosure and accordion

`Disclosure` toggles a single collapsible panel with `aria-expanded`, `aria-controls` and a
smooth height transition (`caret` or `plus` indicator, optional `meta` and `headingLevel`).
`Accordion` stacks items with hairline dividers, supports single or `multiple` open panels,
and moves focus across triggers with ArrowUp, ArrowDown, Home and End.

## Section header and page intro

`SectionHeader` groups a heading, optional label, index and introduction. Choose its document
heading level independently of its visual variant. `PageIntro` provides a page-level heading,
optional eyebrow and introductory content.

## Social links

`SocialLinks` groups labelled icon links in a named navigation landmark. Supply destinations,
labels and icons for each product; a tooltip repeats each icon's label visually.

## Chip list and filter bar

`ChipList` displays static topics or technologies. `FilterBar` uses independent controlled
filter chips; `selected` and `onChange` keep filtering logic in the consuming product. Give each
item a unique `value` and an accessible text label. Provide `label` to distinguish lists when needed.

## Card, row and empty state

`Card` groups one item on a bordered or flat surface. `padding="spacious"` gives a lone panel, such as a sign-in card, `--w-space-8` padding. Optional `media` accepts visual content,
such as `Figure`, at the card edge by default or within its padding with `mediaPlacement="inset"`.
Compose its content with badges, links, bylines and actions as needed. `Row` displays a label, content and
optional independent actions. `EmptyState` explains an empty result and can include an action.

`ProductCard`, `ArticleCard` and `ProjectCard` provide structured product, editorial and project
compositions. Article bookmarks are controlled by the caller; product and project content and
links are supplied by the caller. Article layouts include grid and horizontal, and project cards
can be featured or wide. Article cards also support the tall layout.

## Byline

`Byline` combines an author's avatar and name with optional metadata and a linked name.

## Dialog and pagination

`Dialog` uses a native modal dialog and leaves its open state to the caller. `size="narrow"` makes it at least `--w-layout-panel-narrow` wide, wider when its content needs it, with `--w-space-8` padding, for single-column forms such as a sign-in, a code or a new password. A dialog never scrolls sideways: long words and button labels wrap, and anything wider is clipped. Escape and a click
on the backdrop call `onClose` (a press that starts inside the dialog, such as a text selection,
never closes it). Opening and closing fade, backdrop included, so closing one dialog while
opening another in the same render cross-fades between them. `ConfirmDialog` adds confirmation
and cancellation actions and closes the same way.

- `tone="danger"` is for destructive confirmations: the confirm button becomes a red primary
  with the `trash` icon (override it with `confirmIcon`, for example for a revoke). The title asks
  the question with the record's name ("Delete Acme?") and the body says what is lost and that it
  cannot be undone. The confirm label repeats the verb ("Delete"), never "OK" or "Yes".
- `loading` with `loadingLabel` ("Deleting") shows a spinner on the confirm button and blocks a
  second click while the caller's request runs; the caller closes the dialog when it succeeds and
  shows the error inside `children` (a danger `Notice`) when it fails. Use `w-dialog-trigger` on a button that opens a dialog
  for a consistent minimum width and wrapping long labels. `Pagination` is controlled by the caller and
  requires localized labels for navigation, page numbers and the disabled navigation tooltips.
  Previous and next remain visible even at the first or last page. Below 640px the page numbers
  take their own row, centred, above previous and next.

## Floating actions and upload

`FloatingActions` positions a group of shortcuts. The product supplies their behavior.
`FileUpload` opens the file selector with a tertiary button and passes selected files to the caller,
which handles validation and upload.

## Project brief and bento

`ProjectBrief` shows labelled project details as a description list, and `Bento` arranges content
in a responsive grid.

## Marquee

`Marquee` repeats a list of text continuously, with no pause control, and stands still when
reduced motion is requested. Keep it decorative: never put information or links in it.

## Cookie consent

`CookieConsent` presents accept, reject and optional preferences actions. Provide both
`preferencesLabel` and `onPreferences` to show the preferences action. `CookiePreferences`
reopens the product's settings elsewhere. The consuming product owns consent storage and tracking.

Everything still pending is in [roadmap.md](/docs/roadmap.md).

## Responsive tabs and data state

- `ResponsiveTabs`: the same `items` as `Tabs`; from `md` (768px) the tab list shows, below it a
  `Select` with the same options takes its place. Use it for module tabs bound to the URL.
- `DataState`: switches between `loading` (a `Spinner` with `loadingLabel`, or the `loading`
  node), `error` (a danger `Notice`), `empty` (an `EmptyState`) and `ready` (its children). Every
  screen that fetches uses it instead of its own conditionals.

## Action bar, money and tag input

- `ActionBar`: the moves of a record. The first action is primary, the next ones secondary;
  past `visible` (3) they go into a `DropdownMenu` named `moreLabel`. The primary sits on the
  right and the menu on the left. Each action carries its
  icon, `tone`, `loading` and `disabledReason`.
- `Money` and `formatMoney`: an amount in its currency (COP, CLP and JPY without decimals), with
  an optional `equivalent` in another currency and signed tones for income and expense.
  `convertMoney` applies a rate.
- `MoneyInput`: types an amount in the locale format, formats on blur, offers a currency
  `Select` or a fixed code, and shows the `conversion` with its rate ("COP 4.120 per USD").
- `TagInput`: Enter or comma adds a tag, Backspace removes the last, duplicates are ignored;
  `max` with `limitText` locks the field at the limit; `suggestions` fill a datalist.

## Composer and approval item

- `Composer`: a message field with a send icon button. Enter sends, Shift+Enter starts a new
  line; `emptyReason` explains why sending waits, `pending` blocks it.
- `ApprovalItem`: a pending request in a `Card` with approve (`check`) and reject (secondary
  danger `x`) buttons, `deciding` while the answer travels and the decided `status` afterwards.

## Share actions

`ShareActions` puts icon buttons for `x`, `linkedin`, `facebook`, `whatsapp` and `email` (each
with its accessible name), a copy-link button that names the copied state, and the system share
sheet where the browser offers one (`nativeLabel`). `shareHref` builds the address alone.

# Organisms

## Navbar

`Navbar` combines a supplied `Logo`, `NavLink` navigation links and a primary `Button` CTA. The
`lumina` variant serves Lúmina W page, Blog W and OS; `wavival` uses a content-height mobile menu.
Supply translated labels and links; the consumer owns routes. Navigation collapses when the component
is narrower than 900px, placing the CTA inside the mobile menu. Link groups use `DropdownMenu`
on desktop and mobile. The mobile menu fades and slides; Escape closes it and returns focus to
its trigger. Semantic tokens follow the active light or dark surface.

Navigation in the navbar is text only: links, link groups and account menu items never show
icons, so `NavbarLink`, `NavbarGroup` and the account items take none (an icon passed from
JavaScript is dropped). Controls are icon buttons: menu toggle, theme toggle, search and account.

Signed-in apps (OS, dashboards) pass `account` instead of `cta`: an icon button (`user`) named with
the account label (the person's name) opens a `DropdownMenu` aligned to the end, with the account
actions. Use it for the profile link and sign out, in that order, with sign out last and `danger`.
Do not open a dialog from the CTA to fake a menu. When both are given, `account` wins; in the mobile
menu, choosing an item also closes the menu. `search` takes a `ModuleSearch`, shown on desktop and
next to the menu toggle on mobile.

On desktop the controls read, left to right, search, `status` (the sync indicator), language and
theme, with one equal gap between them. Pass `account.identity` (`name`, `detail` such as the role,
optional photo `src`) to show the person instead of the icon button: a small `Avatar`, the name and
the detail under it, and a caret that turns when the menu opens.

```tsx
<Navbar
  {...props}
  account={{
    label: user.name,
    items: [
      { label: t.profile, href: '/profile' },
      { label: t.signOut, danger: true, onSelect: logout },
    ],
  }}
  search={<ModuleSearch {...searchProps} />}
/>
```

## Module search

`ModuleSearch` is the app-wide search of signed-in apps: a search icon button, and Ctrl+K (⌘K on
Apple devices), open a modal, horizontally centred, that filters the product's modules, sections and
actions as the user types. With an empty query it lists the `primary` items (all items when none is
primary). Matching ignores accents and case and also reads `category` and `keywords` (synonyms, old
names, the other language). Arrows move, Enter opens the highlighted result, Escape clears the query
and then closes.

Items with `href` render as links, so the product's router intercepts the click; items with
`onSelect` run an action. The category shows as a subtle badge. Pass translated labels; the product
builds the item list from what the user may open. Use one per page: the shortcut is global, so turn
it off (`shortcut={false}`) on any extra instance.

```tsx
<ModuleSearch
  label={t.search}
  placeholder={t.searchPlaceholder}
  resultsLabel={t.results}
  emptyTitle={(query) => t.noMatch(query)}
  items={[
    {
      id: 'products',
      label: t.products,
      category: t.module,
      icon: 'stack',
      href: '/products',
      primary: true,
    },
    { id: 'profile', label: t.profile, category: t.account, icon: 'user', onSelect: openProfile },
  ]}
/>
```

## Authentication

Organisms for every signed-out screen. They hold the form state and validation only: the product
calls its auth service in the callbacks, passes `pending` and the step it is on, reports every
outcome in a toast outside the form, and supplies every label (the library has no copy of its
own). Each one goes inside the `AuthPanel` template (`src/components/templates`), the centred card with the page heading (`level 1`), an
optional description, header and footer; the header carries the base `Logo` molecule of the
product's brand; `width="compact"` is the standard width for
forms with two columns and for the code screens (`CodeVerification`, `TwoFactorSetup`), so every
screen of the flow but sign-in shares one width.

| Organism           | Screen                                                        | Calls back with                        |
| ------------------ | ------------------------------------------------------------- | -------------------------------------- |
| `SignInForm`       | Email and password, one column                                | `{ email, password }`                  |
| `SignUpForm`       | Name, email, password twice, consent                          | `{ name, email, password }`            |
| `CodeVerification` | Six-digit code: authenticator or email                        | The code; `onResend` after a countdown |
| `TwoFactorSetup`   | QR code, copyable key and the first code                      | The code                               |
| `PasswordRecovery` | Two steps: verify, then a new password                        | `onSendCode`, `onVerify`, `onReset`    |
| `SocialSignIn`     | Google, GitHub or LinkedIn logo and name, logo only on phones | `onProvider` with the provider         |

Layout:

- Fields sit in two columns above the small breakpoint (640px) and one below it (`SignUpForm`,
  `PasswordRecovery`); `SignInForm` keeps one column.
- A code input and its submit button share a row, two columns, one below the breakpoint.
- Every other button sits on the right, by variant from right to left: primary, secondary,
  tertiary; when the row wraps, the primary keeps the top line. A form never shows two buttons
  of the same tier side by side; a further action takes `ghost` (resend in the recovery).
- `SignInForm` and `SignUpForm` take optional identity providers (`providers`, `socialLabels`,
  `onProvider`): any of Google, GitHub and LinkedIn above the form, one equal column each at
  every width, with the logo and the brand name, only the logo below the small breakpoint; the
  accessible name is the full label ("Continue with Google"). Then an "or" divider. They are disabled while the form is
  pending. The product starts the provider's OAuth flow in `onProvider`.
- The instruction, QR code and key of `TwoFactorSetup` are centred; the QR image always sits on a
  light surface, so scanners read it in the dark theme.

Behaviour:

- The submit button stays disabled until every required field is filled (and the consent is
  ticked, and a code holds six digits); its `disabledReason` is the `fillRequired` label.
- Format errors (email, password length and match) show under their field after a submit.
- Code inputs keep digits only.
- A resend countdown takes an epoch time (`resendAvailableAt`, `codeSentAt`); while it runs the
  resend button is disabled and its label is the remaining time.
- `PasswordRecovery` offers the methods in `methods` (email code, authenticator app). With one, the
  method select is hidden. The email method sends the code first, then opens the code input. Blocks
  open and close with an eased height and opacity transition (`--w-duration-moderate`,
  `--w-easing-standard`), off under reduced motion.

```tsx
<AuthPanel
  header={<Logo brand="lumina-w" src={logoMark} />}
  title={t.signIn}
  description={t.signInHint}
>
  <SignInForm
    labels={t.signInForm}
    pending={pending}
    onSubmit={({ email, password }) => signIn(email, password).catch(() => toast(t.wrongPair))}
    onForgotPassword={() => router.push('/recover')}
  />
</AuthPanel>
```

## Data and workflow

| Organism           | What it shows                                                                                     | Below `sm` (640px)                           |
| ------------------ | ------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| `FilterToolbar`    | `role="toolbar"` with `search`, `filters`, `view`, `actions`, `summary` and a clear button        | slots wrap                                   |
| `DataTable`        | typed `columns`, sortable headers (`aria-sort`), selection, row actions, `empty`, `footer`        | rows stack; each cell keeps its label        |
| `RecordList`       | records with title, link, description, media, badges, meta and actions; `rows` or `cards`         | one column                                   |
| `DetailDialog`     | a `Dialog` with status, labelled fields, free content and actions                                 | full width                                   |
| `SchemaForm`       | a `Form` built from field specs: text, email, number, select, checkbox, date, money, tags         | one column                                   |
| `StageBoard`       | kanban columns with drag and drop and a move menu per card for keyboard and touch                 | columns scroll sideways with snap            |
| `Timeline`         | events with time, actor, icon and a tone per marker                                               | unchanged                                    |
| `Conversation`     | a `role="log"` of messages, own ones at the end, with typing state and a `Composer`               | unchanged                                    |
| `NotificationList` | notifications with unread and urgent marks read to screen readers, opened through `onOpen`        | unchanged                                    |
| Charts             | `LineChart`, `BarChart` (stacked, negatives), `Sparkline`, `CohortGrid`, colours `chart-1` to `5` | axes keep their labels; a data table is read |

Charts draw in SVG from the `--w-color-chart-*` tokens, which reach 3:1 against the surface in
both themes, and always carry a hidden table with the same figures.

## Publishing

| Organism          | What it shows                                                                                                                    |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `ArticleHeader`   | category, `h1`, standfirst, `Byline`, `Meta`, actions and cover                                                                  |
| `FeaturedPost`    | the lead story: a large visual (image or `art`) beside eyebrow, title, standfirst and author; the whole card links               |
| `TableOfContents` | links to the headings, the one in view marked with `aria-current`, following the scroll unless `activeId` is given               |
| `ReadingProgress` | a `ProgressBar` fixed to the top that fills as the article (`targetId`) or the page is read                                      |
| `AuthorCard`      | portrait, name, `headline`, bio, social links and an action                                                                      |
| `RelatedPosts`    | two or three posts with image, title and facts; renders nothing when empty                                                       |
| `Comments`        | a `Composer` for a new comment (or `signedOut`), nested threads that indent up to `maxDepth`, a reply field per comment          |
| `Prose`           | long-form typography from tokens: headings, lists, quotes, code, tables that scroll inside their box, images, rules              |
| `MarkdownEditor`  | write and preview tabs, a toolbar (headings, bold, italic, link, lists, quote, code); `renderPreview` uses the product's parser  |
| `Newsletter`      | title, pitch, one email field checked before `onSubmit`, and the success or error outcome; one design that follows its own width |
| `ContactBand`     | the closing call to action: title, a line, one or two buttons and contact details; `inverse` sets it on the dark surface         |
| `Invitation`      | who invited, to what and with which role, then the accept form; an expired, used or unknown link shows `unavailable`             |

`Prose` takes React elements only. A product that renders user markdown sanitizes it before
turning it into elements; w-ui never injects HTML strings.

## Marketing sites

| Organism         | What it shows                                                                                                             |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `Hero`           | the promise as `h1`, a lead, actions and proof; with `media` it splits in two columns from `lg`                           |
| `FeatureGrid`    | items with icon, title, copy, points, meta and action, in 2, 3 or 4 columns; `cards` or `plain`; tones for pains or gains |
| `Pricing`        | plans side by side with price, inclusions and action; the `highlighted` one carries a border and its badge                |
| `ProductFeature` | one capability: copy and checked points beside a visual; `reverse` alternates                                             |
| `CaseStudy`      | header, cover, `ProjectBrief`, results as `Stat`s and numbered sections with a sticky index from `lg`                     |
| `ProjectGrid`    | projects as linked image cards with meta and tags; `featuredFirst` spans the first one                                    |
| `FaqSection`     | an `Accordion` of questions with an optional aside; `faqJsonLd` returns the schema.org data                               |
| `Statement`      | a large sentence with its development: manifesto, agitation; `inverse` and `center`                                       |
| `ProcessSteps`   | numbered steps with duration and copy, in a row from `lg`                                                                 |
| `Agenda`         | follow-ups grouped by day, each with time, tone, status badge, meta and actions                                           |
| `ProcessGuide`   | a process as a checklist with the progress on top and instructions per step in a `Disclosure`                             |

Images in `Hero`, `ProductFeature`, `CaseStudy` and `ProjectGrid` show whole (`object-fit:
contain`), never cropped, on the frame's subtle background.

A landing page is these organisms in the order the product chooses: `Hero`, `FeatureGrid` with
`tone="danger"` for the problem, `Statement` for the agitation or the manifesto, `ProductFeature`
for the solution, `ProcessSteps`, `FeatureGrid` for why us, `Pricing`, `FaqSection` and
`ContactBand`.

## Templates

Templates are page skeletons: they place regions, never decide what goes in them. Every region
is an optional slot except the main content, so each product chooses which cards, sections and
actions a screen shows, and in which order, by passing w-ui components into the slots. A region
that is not passed renders nothing. No template carries copy, data or behaviour of its own.

| Template         | Regions (all optional but `children`)                                         | From `lg` (1024px)                       |
| ---------------- | ----------------------------------------------------------------------------- | ---------------------------------------- |
| `AppShell`       | `sidebar`, `header`, `notices`, `breadcrumbs`, `children`, `footer`           | sidebar shown and sticky; below, hidden  |
| `ModulePage`     | `header`, `notices`, `children`, `footer`                                     | one column                               |
| `DashboardPage`  | `header`, `stats`, `children` (panels), `columns` 1 or 2                      | panels in two columns when `columns={2}` |
| `ListDetailPage` | `header`, `toolbar`, `children` (list), `detail`, `detailLabel`, `pagination` | list and sticky detail side by side      |
| `ArticlePage`    | `progress`, `header`, `cover`, `toc`, `children`, `aside`, `after`            | rails beside the reading column          |
| `ListingPage`    | `header`, `featured`, `toolbar`, `stickyToolbar`, `children`, `pagination`    | one column                               |
| `ProfilePage`    | `header`, `children`, `aside`                                                 | aside beside the content                 |
| `LegalPage`      | `header`, `children`, `footer`                                                | text capped at `--w-layout-reading`      |
| `AuthPanel`      | see [Authentication](#authentication)                                         | centred card                             |

Below `lg` every region stacks in the order above. The pieces that usually fill them:

- `PageHeader`: title with optional eyebrow, description, meta, actions, media and stats;
  `size="hero"` for publishing pages.
- `StatGrid`: a row of `Stat` figures, framed in cards unless `framed={false}`, wrapping from
  one column on phones.
- `SectionCard` (molecule): a `Card` with a title, optional badge, description and actions, and
  a body that stacks whatever it is given.

A screen a product needs that no template fits becomes a new template here, never a local
layout.
