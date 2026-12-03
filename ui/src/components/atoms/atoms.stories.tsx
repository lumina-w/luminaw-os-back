import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState, type ReactNode } from 'react';
import { Modes, Usage } from '@/components/story-kit';
import { Avatar } from '@/components/atoms/avatar/avatar';
import { ChoiceChip } from '@/components/atoms/choice-chip/choice-chip';
import { Code } from '@/components/atoms/code/code';
import { List, Marker } from '@/components/atoms/marker/marker';
import { NavLink } from '@/components/atoms/nav-link/nav-link';
import { Price } from '@/components/atoms/price/price';
import { Tag } from '@/components/atoms/tag/tag';
import { LanguageToggle, ThemeToggle, type Theme } from '@/components/atoms/toggles/toggles';
import { Badge, StatusBadge } from '@/components/atoms/badge/badge';
import { Button, IconButton } from '@/components/atoms/button/button';
import { Chip, FilterChip } from '@/components/atoms/chip/chip';
import { Divider } from '@/components/atoms/divider/divider';
import { Eyebrow } from '@/components/atoms/eyebrow/eyebrow';
import { FloatingButton } from '@/components/atoms/floating-button/floating-button';
import { Checkbox, ErrorText, HelperText, Input, Label, Radio, Textarea } from '@/components/atoms/form/form';
import { Select } from '@/components/atoms/select/select';
import { Icon, iconNames } from '@/components/atoms/icon/icon';
import { Index, Numeral } from '@/components/atoms/index-number/index-number';
import { Kbd } from '@/components/atoms/kbd/kbd';
import { ProgressBar } from '@/components/atoms/progress-bar/progress-bar';
import { Skeleton } from '@/components/atoms/skeleton/skeleton';
import { Slider } from '@/components/atoms/slider/slider';
import { Switch } from '@/components/atoms/switch/switch';
import { Tooltip } from '@/components/atoms/tooltip/tooltip';
import { Spinner } from '@/components/atoms/spinner/spinner';
import { StatusDot } from '@/components/atoms/status-dot/status-dot';
import { Heading, Text, textStyles, textTones } from '@/components/atoms/text/text';
import { TextLink } from '@/components/atoms/text-link/text-link';
import tokens from '@/tokens/tokens.json';
import wavivalIcon from '@/assets/brands/wavival/icon-192.png';

const meta = {
  title: 'Atoms/Overview',
  tags: ['!dev'],
  component: Button,
  args: { children: 'Default', icon: 'arrow-right' },
} satisfies Meta<typeof Button>;

export default meta;
type Story = StoryObj<typeof meta>;

const buttonUsage = [
  {
    variant: 'primary',
    use: 'The one main action of a view or section: quote, contact, publish, sign in. One per section.',
  },
  {
    variant: 'secondary',
    use: 'An alternative next to a primary, or a main action that should not compete with the content: see the case, see the plans.',
  },
  {
    variant: 'ghost',
    use: 'Low-emphasis actions inside toolbars, cards and menus: edit, filter, cancel.',
  },
] as const;

export const Buttons: Story = {
  render: () => (
    <Modes>
      {buttonUsage.map(({ variant, use }) => (
        <Usage key={variant} title={variant} use={use}>
          <Button icon="arrow-right" variant={variant}>
            Default
          </Button>
          <Button icon="arrow-right" size="md" variant={variant}>
            Medium
          </Button>
          <Button icon="arrow-right" size="compact" variant={variant}>
            Compact
          </Button>
          <Button
            disabled
            disabledReason="Complete the form first"
            icon="arrow-right"
            variant={variant}
          >
            Disabled
          </Button>
          <Button icon="paper-plane-tilt" loading loadingLabel="Sending" variant={variant}>
            Send
          </Button>
        </Usage>
      ))}
      <Usage
        title="tertiary"
        use="Underlined blue text that closes a block or a list: view all, read more. Never carries an icon."
      >
        <Button variant="tertiary">Default</Button>
        <Button disabled disabledReason="No more posts to load" variant="tertiary">
          Disabled
        </Button>
        <Button loading loadingLabel="Loading" variant="tertiary">
          Load more
        </Button>
      </Usage>
    </Modes>
  ),
};

export const IconButtons: Story = {
  render: () => (
    <Modes>
      <Usage
        title="icon button"
        use="Actions with a universal icon and no room for text: theme, menu, share, social profiles. md (44px) in bars, lg (50px) in heroes and footers."
      >
        <IconButton icon="moon" label="Dark mode" />
        <IconButton icon="moon" label="Dark mode" size="lg" />
        <IconButton
          disabled
          disabledReason="Theme is set by your system"
          icon="moon"
          label="Unavailable"
        />
        <IconButton icon="moon" label="Loading" loading />
      </Usage>
      <Usage
        title="toggle"
        use="Two-state actions. Name the state when it changes (Save to Saved); otherwise aria-pressed carries it."
      >
        <IconButton icon="bookmark-simple" label="Save" pressed={false} pressedLabel="Saved" />
        <IconButton icon="bookmark-simple-fill" label="Save" pressed pressedLabel="Saved" />
        <IconButton count={12} icon="heart" label="Likes" pressed={false} />
        <IconButton count={13} icon="heart-fill" label="Likes" pressed />
      </Usage>
    </Modes>
  ),
};

export const FloatingButtons: Story = {
  render: () => (
    <Modes>
      <Usage
        title="floating button"
        use="Persistent link to a destination; the parent positions it. Choose its target for each use."
      >
        <FloatingButton href="#whatsapp" icon="logo-whatsapp" label="WhatsApp" target="_self" />
      </Usage>
    </Modes>
  ),
};

export const Spinners: Story = {
  render: () => (
    <Modes>
      <Usage
        title="spinner"
        use="Wait of unknown length inside a control or a region. Buttons show it by themselves while loading."
      >
        <span className="text-link">
          <Spinner size="sm" />
        </span>
        <span className="text-link">
          <Spinner label="Loading" />
        </span>
        <span className="text-link">
          <Spinner size="lg" />
        </span>
      </Usage>
    </Modes>
  ),
};

export const TextLinks: Story = {
  render: () => (
    <Modes>
      <Usage title="inline" use="Links inside running text.">
        <p className="text-body-md">
          Read the <TextLink href="#text-links">privacy policy</TextLink> before sending.
        </p>
      </Usage>
      <Usage
        title="list"
        use="Footer and navigation lists. The link to the page on display turns blue."
      >
        <TextLink href="#text-links" variant="list">
          Default
        </TextLink>
        <TextLink current href="#text-links" variant="list">
          Current page
        </TextLink>
      </Usage>
    </Modes>
  ),
};

export const Labels: Story = {
  render: () => (
    <Modes>
      <Usage title="eyebrow" use="Short label above a section title.">
        <Eyebrow>Link tone</Eyebrow>
        <Eyebrow rule tone="muted">
          Muted with rule
        </Eyebrow>
      </Usage>
      <Usage title="index" use="Two-digit position in a numbered list or process.">
        <Index value={1} />
        <Index tone="muted" value={3} />
      </Usage>
    </Modes>
  ),
};

export const Chips: Story = {
  render: () => (
    <Modes>
      <Usage title="chip" use="Tags, tools and technologies. Not interactive.">
        <Chip>Default</Chip>
        <Chip count={8}>With count</Chip>
      </Usage>
      <Usage title="filter chip" use="Filters that switch on and off.">
        <FilterChip selected={false}>Not selected</FilterChip>
        <FilterChip count={8} selected>
          Selected
        </FilterChip>
        <FilterChip disabled disabledReason="No posts in this tag yet" selected={false}>
          Disabled
        </FilterChip>
      </Usage>
    </Modes>
  ),
};

export const Badges: Story = {
  render: () => (
    <Modes>
      <Usage title="badge" use="Highlight a property of an item: new, featured, category.">
        <Badge>Solid</Badge>
        <Badge variant="outline">Outline</Badge>
        <Badge variant="subtle">Subtle</Badge>
      </Usage>
      <Usage
        title="status badge"
        use="The state of a record or product: live, coming soon, published, rejected."
      >
        <StatusBadge tone="success">Live</StatusBadge>
        <StatusBadge tone="info">In review</StatusBadge>
        <StatusBadge tone="warning">Coming soon</StatusBadge>
        <StatusBadge tone="danger">Rejected</StatusBadge>
        <StatusBadge tone="neutral">Draft</StatusBadge>
      </Usage>
      <Usage title="status dot" use="Compact state next to a name, in lists and menus.">
        <StatusDot tone="success">Available</StatusDot>
        <StatusDot tone="info">In progress</StatusDot>
        <StatusDot size="lg" tone="warning">
          Paused
        </StatusDot>
        <StatusDot tone="danger">Offline</StatusDot>
        <StatusDot tone="neutral">Archived</StatusDot>
      </Usage>
    </Modes>
  ),
};

export const Dividers: Story = {
  render: () => (
    <Modes>
      <Usage title="divider" use="default between rows; strong opens a section.">
        <div className="grid w-full gap-6">
          <Divider />
          <Divider variant="strong" />
          <Divider>Or</Divider>
        </div>
      </Usage>
    </Modes>
  ),
};

const styleSpec = tokens.font.style as Record<
  string,
  { size: string; lineHeight: string; letterSpacing: string; weight: string }
>;

export const Typography: Story = {
  render: () => (
    <Modes>
      <Heading className="sr-only" level={2}>
        Text styles
      </Heading>
      {textStyles.map((style) => {
        const spec = styleSpec[style]!;
        return (
          <div className="grid gap-1 border-b border-border pb-4" key={style}>
            <Text as="span" tone="secondary" variant="caption-sm">
              {style} · {spec.size} · {spec.weight} · line {spec.lineHeight} · tracking{' '}
              {spec.letterSpacing}
            </Text>
            <Text as="span" variant={style}>
              Lúmina W
            </Text>
          </div>
        );
      })}
    </Modes>
  ),
};

const toneUsage: Record<string, string> = {
  primary: 'Default copy and headings.',
  secondary: 'Supporting copy, metadata and captions.',
  link: 'Blue for interactive text and highlighted words.',
  accent: 'Blue for emphasis that is not interactive: indexes, figures.',
  success: 'Confirmation messages.',
  warning: 'Warnings that do not block.',
  danger: 'Errors and destructive outcomes.',
  info: 'Neutral notices.',
};

export const TextTones: Story = {
  render: () => (
    <Modes>
      {textTones
        .filter((tone) => tone in toneUsage)
        .map((tone) => (
          <div className="grid gap-1" key={tone}>
            <Text tone={tone} variant="heading-sm">
              {tone}
            </Text>
            <Text tone={tone}>{toneUsage[tone]}</Text>
          </div>
        ))}
      <div className="grid gap-1 bg-inverse p-4">
        <Text tone="inverse" variant="heading-sm">
          inverse
        </Text>
        <Text tone="inverse">Only on the inverse background.</Text>
      </div>
      <div className="grid gap-1 bg-action p-4">
        <Text tone="on-action" variant="heading-sm">
          on-action
        </Text>
        <Text tone="on-action">Only on the action color.</Text>
      </div>
    </Modes>
  ),
};

const budgets = [
  { value: 's', label: 'Under USD 1,000' },
  { value: 'm', label: 'USD 1,000 to 5,000' },
  { value: 'l', label: 'USD 5,000 to 20,000' },
  {
    value: 'x',
    label: 'Over USD 20,000',
    disabled: true,
    disabledReason: 'Not offered in your region',
  },
];

function FieldBox({ children }: { children: ReactNode }) {
  return <div className="grid w-full max-w-sm gap-2">{children}</div>;
}

export const FormControls: Story = {
  render: () => (
    <Modes>
      <Usage title="input" use="Single-line text. Label above, helper or error below.">
        <FieldBox>
          <Label htmlFor="name-default" required>
            Default
          </Label>
          <Input id="name-default" placeholder="Placeholder" required />
        </FieldBox>
        <FieldBox>
          <Label htmlFor="name-filled" optionalText="Optional">
            Filled
          </Label>
          <Input aria-describedby="name-filled-help" defaultValue="Lúmina W" id="name-filled" />
          <HelperText id="name-filled-help">Helper text</HelperText>
        </FieldBox>
        <FieldBox>
          <Label htmlFor="name-invalid" required>
            Invalid
          </Label>
          <Input
            aria-describedby="name-invalid-error"
            defaultValue="name@"
            id="name-invalid"
            invalid
            required
          />
          <ErrorText id="name-invalid-error">Error text</ErrorText>
        </FieldBox>
        <FieldBox>
          <Label htmlFor="name-disabled">Disabled</Label>
          <Input
            defaultValue="Disabled"
            disabled
            disabledReason="Set by your account"
            id="name-disabled"
          />
        </FieldBox>
      </Usage>
      <Usage title="textarea" use="Long answers: project details, comments.">
        <FieldBox>
          <Label htmlFor="message">Default</Label>
          <Textarea id="message" placeholder="Placeholder" />
        </FieldBox>
      </Usage>
      <Usage
        title="select"
        use="One choice among more than five options. Styled list with a fade and slide on open and close; keyboard: arrows, Home, End, Enter, Escape."
      >
        <FieldBox>
          <Label htmlFor="budget-empty">Not selected</Label>
          <Select
            emptyText="No budgets available"
            id="budget-empty"
            options={budgets}
            placeholder="Choose a budget"
          />
        </FieldBox>
        <FieldBox>
          <Label htmlFor="budget-chosen">Selected</Label>
          <Select
            defaultValue="m"
            emptyText="No budgets available"
            id="budget-chosen"
            options={budgets}
          />
        </FieldBox>
        <FieldBox>
          <Label htmlFor="budget-invalid" required>
            Invalid
          </Label>
          <Select
            aria-describedby="budget-invalid-error"
            emptyText="No budgets available"
            id="budget-invalid"
            invalid
            options={budgets}
            placeholder="Choose a budget"
          />
          <ErrorText id="budget-invalid-error">Error text</ErrorText>
        </FieldBox>
        <FieldBox>
          <Label htmlFor="budget-disabled">Disabled</Label>
          <Select
            defaultValue="s"
            disabled
            disabledReason="Budget is locked once the quote is sent"
            emptyText="No budgets available"
            id="budget-disabled"
            options={budgets}
          />
        </FieldBox>
      </Usage>
      <Usage
        title="checkbox"
        use="Independent yes or no choices, and consent. Styled box; the check scales in."
      >
        <Checkbox>Not checked</Checkbox>
        <Checkbox defaultChecked>Checked</Checkbox>
        <Checkbox invalid>Invalid</Checkbox>
        <Checkbox disabled disabledReason="Required by the terms">
          Disabled
        </Checkbox>
      </Usage>
      <Usage
        title="radio"
        use="One choice among two to five visible options. Styled circle; the dot scales in."
      >
        <fieldset className="flex flex-wrap gap-4 border-0 p-0">
          <legend className="sr-only">Stage</legend>
          <Radio name="stage">Not selected</Radio>
          <Radio defaultChecked name="stage">
            Selected
          </Radio>
          <Radio disabled disabledReason="Not open yet" name="stage">
            Disabled
          </Radio>
        </fieldset>
      </Usage>
    </Modes>
  ),
};

export const Avatars: Story = {
  render: () => (
    <Modes>
      <Usage
        title="avatar"
        use="A person: author, commenter, signed-in user. Initials without a photo."
      >
        <Avatar name="Ana Torres" size="sm" />
        <Avatar name="Ana Torres" />
        <Avatar name="Ana Torres" size="lg" />
        <Avatar name="Ana Torres" size="xl" />
        <Avatar name="Wavival" size="lg" src={wavivalIcon} />
      </Usage>
    </Modes>
  ),
};

export const Utilities: Story = {
  render: () => (
    <Modes>
      <Usage title="progress bar" use="Reading progress and page loading.">
        <div className="grid w-full gap-4">
          <ProgressBar label="Reading progress" value={0} />
          <ProgressBar label="Reading progress" value={40} />
          <ProgressBar label="Loading" value={100} />
        </div>
      </Usage>
      <Usage title="kbd" use="Keyboard shortcuts in hints and search.">
        <Text as="span" tone="secondary" variant="caption">
          Search <Kbd>Ctrl</Kbd> <Kbd>K</Kbd>
        </Text>
      </Usage>
      <Usage
        title="skip link: focused look"
        use="First element of every page. Hidden until a keyboard user presses Tab, then it appears at the top left and jumps to the main content."
      >
        <Button className="w-skip-link--preview" href="#skip-demo" icon="arrow-down" variant="skip">
          Skip to content
        </Button>
      </Usage>
      <Usage
        title="skip link: live"
        use="Click inside this panel and press Tab: it appears in the corner of the box below."
      >
        <div className="relative h-16 w-full border border-dashed border-border">
          <Button href="#skip-demo" icon="arrow-down" variant="skip">
            Skip to content
          </Button>
          <span id="skip-demo" />
        </div>
      </Usage>
    </Modes>
  ),
};

function ThemeToggleDemo() {
  const [theme, setTheme] = useState<Theme>('light');
  return <ThemeToggle label="Dark theme" onThemeChange={setTheme} theme={theme} />;
}

export const LinksAndToggles: Story = {
  render: () => (
    <Modes>
      <Usage
        title="nav link: bar"
        use="Site header links. The underline grows on hover; the blue bar marks the current page."
      >
        <NavLink href="#services">Services</NavLink>
        <NavLink current href="#work">
          Work
        </NavLink>
        <NavLink external href="https://example.com">
          Blog
        </NavLink>
      </Usage>
      <Usage
        title="nav link: pill"
        use="App navigation (Lúmina W OS, Blog W panel). The current page is tinted blue."
      >
        <NavLink href="#home" variant="pill">
          Home
        </NavLink>
        <NavLink current href="#clients" variant="pill">
          Clients
        </NavLink>
        <NavLink href="#billing" variant="pill">
          Billing
        </NavLink>
      </Usage>
      <Usage
        title="language toggle"
        use="Shows the code of the other language version and leads to it."
      >
        <LanguageToggle code="EN" href="#en" lang="en" language="English" />
        <LanguageToggle code="ES" href="#es" lang="es" language="Español" />
      </Usage>
      <Usage
        title="theme toggle"
        use="Sun in the light theme, moon in the dark one; they cross-fade. Pressed while dark."
      >
        <ThemeToggleDemo />
      </Usage>
      <Usage
        title="external text link"
        use="A link to another site inside prose or a list; opens a new tab."
      >
        <TextLink external href="https://example.com">
          Source on GitHub
        </TextLink>
      </Usage>
    </Modes>
  ),
};

export const Tags: Story = {
  render: () => (
    <Modes>
      <Usage title="tag" use="Linked topic of a post. Fills blue on hover and on its own tag page.">
        <Tag href="#ai">AI</Tag>
        <Tag current href="#security">
          Security
        </Tag>
        <Tag href="#web" variant="ghost">
          Web
        </Tag>
      </Usage>
      <Usage
        title="choice chip"
        use="Form options shown as chips: budget, service, topic. Brand blue when chosen."
      >
        <fieldset className="flex flex-wrap gap-2 border-0 p-0">
          <legend className="sr-only">Budget</legend>
          <ChoiceChip name="budget-chip" value="s">
            Under 2M
          </ChoiceChip>
          <ChoiceChip defaultChecked name="budget-chip" value="m">
            2M to 5M
          </ChoiceChip>
          <ChoiceChip name="budget-chip" value="l">
            Over 5M
          </ChoiceChip>
          <ChoiceChip
            disabled
            disabledReason="Not offered in your region"
            name="budget-chip"
            value="x"
          >
            Unavailable
          </ChoiceChip>
        </fieldset>
      </Usage>
    </Modes>
  ),
};

export const MarkersAndCode: Story = {
  render: () => (
    <Modes>
      <Usage
        title="marker"
        use="Decorative shapes: meta separator (diamond), unread or legend dot, dash."
      >
        <Marker />
        <Marker size="md" tone="accent" />
        <Marker shape="dot" size="md" tone="accent" />
        <Marker shape="dot" size="md" tone="success" />
        <Marker shape="dash" size="md" tone="accent" />
      </Usage>
      <Usage
        title="list"
        use="Features of a service or a plan. Dash by default; check for what is included."
      >
        <List>
          <li>Discovery and scope</li>
          <li>Design and build</li>
        </List>
        <List marker="check">
          <li>Hosting included</li>
          <li>Monthly report</li>
        </List>
        <List marker="diamond">
          <li>Short facts</li>
          <li>Side notes</li>
        </List>
      </Usage>
      <Usage title="inline code" use="Commands, file names and values inside prose.">
        <Text as="p" variant="body-sm">
          Run <Code>pnpm build</Code> before publishing.
        </Text>
      </Usage>
    </Modes>
  ),
};

export const PricesAndNumerals: Story = {
  render: () => (
    <Modes>
      <Usage title="price" use="Amounts always carry the currency code; COP without decimals.">
        <Text as="span" variant="heading-sm">
          <Price amount={1500000} currency="COP" period="/ month" />
        </Text>
        <Text as="span" variant="heading-sm">
          <Price amount={390} currency="USD" period="/ month" />
        </Text>
      </Usage>
      <Usage title="numeral" use="Large faint number behind a section or card. Decorative only.">
        <div className="relative">
          <Numeral value={1} />
          <Text as="p" className="absolute bottom-2 left-2" variant="heading-xs">
            Discovery
          </Text>
        </div>
      </Usage>
    </Modes>
  ),
};

export const Switches: Story = {
  render: () => (
    <Modes>
      <Usage
        title="switch"
        use="A setting that applies at once: notifications, autosave, compact view. The label names the setting; on is brand blue. Inside a form that is sent later, use a checkbox."
      >
        <div className="grid gap-1">
          <Switch defaultChecked>Email notifications</Switch>
          <Switch>Autosave drafts</Switch>
          <Switch defaultChecked disabled disabledReason="Required while beta is on">
            Two-step sign in
          </Switch>
          <Switch disabled disabledReason="Coming soon">
            Beta features
          </Switch>
        </div>
      </Usage>
    </Modes>
  ),
};

export const Sliders: Story = {
  render: () => (
    <Modes>
      <Usage
        title="slider"
        use="A value on a range when the exact number matters less than the position: budget, team size, filters by amount. The filled part is brand blue."
      >
        <div className="grid w-full gap-2">
          <Slider aria-label="Team size" defaultValue={4} max={20} min={1} showValue />
          <Slider
            aria-label="Monthly budget"
            defaultValue={2000000}
            formatValue={(value) => `$${(value / 1000000).toFixed(1)}M`}
            max={10000000}
            min={500000}
            showValue
            step={500000}
          />
          <Slider
            aria-label="Volume"
            defaultValue={30}
            disabled
            disabledReason="Muted by the system"
          />
        </div>
      </Usage>
    </Modes>
  ),
};

export const Tooltips: Story = {
  render: () => (
    <Modes>
      <Usage
        title="tooltip: label"
        use="Names an icon-only button for sighted users. Hover or Tab to the button; Escape closes it."
      >
        <Tooltip content="Share" kind="label">
          <IconButton icon="share-network" label="Share" />
        </Tooltip>
        <Tooltip content="Copy link" kind="label" placement="bottom">
          <IconButton icon="link" label="Copy link" />
        </Tooltip>
      </Usage>
      <Usage
        title="tooltip: description"
        use="Adds a short hint to a control that already has a visible name. Never put links or actions inside."
      >
        <Tooltip content="Takes about two minutes">
          <Button icon="calculator" size="md" variant="secondary">
            Quote
          </Button>
        </Tooltip>
      </Usage>
    </Modes>
  ),
};

export const Skeletons: Story = {
  render: () => (
    <Modes>
      <Usage
        title="skeleton"
        use="Shape of content still loading: post cards, comments, dashboard rows. It breathes slowly and stays still with reduced motion. Use a spinner for a single action and the page loader between pages."
      >
        <div aria-busy="true" className="grid w-full gap-4">
          <Skeleton height="6rem" shape="block" />
          <div className="flex items-center gap-3">
            <Skeleton shape="circle" />
            <Skeleton width="10rem" />
          </div>
          <Skeleton lines={3} />
        </div>
      </Usage>
    </Modes>
  ),
};

export const Icons: Story = {
  render: () => (
    <ul className="grid grid-cols-4 gap-4 text-link sm:grid-cols-7">
      {iconNames.map((name) => (
        <li className="flex flex-col items-center gap-2 text-caption text-fg-muted" key={name}>
          <Icon name={name} size="lg" />
          {name}
        </li>
      ))}
    </ul>
  ),
};
