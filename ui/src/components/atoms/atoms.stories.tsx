import type { Meta, StoryObj } from '@storybook/react-vite';
import type { ReactNode } from 'react';
import { Avatar } from './avatar';
import { Badge, StatusBadge } from './badge';
import { Button, IconButton } from './button';
import { Chip, FilterChip } from './chip';
import { Divider } from './divider';
import { Eyebrow } from './eyebrow';
import { FloatingButton } from './floating-button';
import { Checkbox, ErrorText, HelperText, Input, Label, Radio, Textarea } from './form';
import { Select } from './select';
import { Icon, iconNames } from './icon';
import { Index } from './index-number';
import { Kbd } from './kbd';
import { ProgressBar } from './progress-bar';
import { SkipLink } from './skip-link';
import { Spinner } from './spinner';
import { StatusDot } from './status-dot';
import { Heading, Text, textStyles, textTones } from './text';
import { TextLink } from './text-link';
import tokens from '../../tokens/tokens.json';
import wavivalIcon from '../../assets/brands/wavival/icon-192.png';

const meta = {
  title: 'Atoms',
  component: Button,
  args: { children: 'Default', icon: 'arrow-right' },
} satisfies Meta<typeof Button>;

export default meta;
type Story = StoryObj<typeof meta>;

/*
 * Every story renders the atom on a light and on a dark surface side by side, because the
 * products mix both in one page (dark nav, footer and CTA bands). Labels name the state on
 * display; hover and focus are live.
 */
function Modes({ children }: { children: ReactNode }) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {(['light', 'dark'] as const).map((surface) => (
        <section
          aria-label={`${surface} surface`}
          className="grid content-start gap-6 border border-border bg-canvas p-6 text-fg"
          data-surface={surface}
          key={surface}
        >
          <p className="text-label-sm uppercase text-fg-muted">{surface} surface</p>
          {children}
        </section>
      ))}
    </div>
  );
}

function Usage({ title, use, children }: { title: string; use: string; children: ReactNode }) {
  return (
    <div className="grid gap-3">
      <div>
        <p className="text-label-md uppercase text-fg">{title}</p>
        <p className="text-caption text-fg-muted">{use}</p>
      </div>
      <div className="flex flex-wrap items-center gap-4">{children}</div>
    </div>
  );
}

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
          <Button disabled icon="arrow-right" variant={variant}>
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
        <Button disabled variant="tertiary">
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
        <IconButton disabled icon="moon" label="Unavailable" />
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
        use="One persistent shortcut to a channel (WhatsApp, chat), fixed bottom right. Never for page actions."
      >
        <FloatingButton href="#whatsapp" icon="logo-whatsapp" label="WhatsApp" />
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
        <Index tone="link" value={2} />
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
        <FilterChip disabled selected={false}>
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
        <StatusBadge>Draft</StatusBadge>
      </Usage>
      <Usage title="status dot" use="Compact state next to a name, in lists and menus.">
        <StatusDot tone="success">Available</StatusDot>
        <StatusDot tone="info">In progress</StatusDot>
        <StatusDot size="lg" tone="warning">
          Paused
        </StatusDot>
        <StatusDot tone="danger">Offline</StatusDot>
        <StatusDot>Archived</StatusDot>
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
  { value: 'x', label: 'Over USD 20,000', disabled: true },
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
          <Input defaultValue="Disabled" disabled id="name-disabled" />
        </FieldBox>
        <FieldBox>
          <Label htmlFor="name-readonly">Read only</Label>
          <Input defaultValue="Read only" id="name-readonly" readOnly />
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
          <Select id="budget-empty" options={budgets} placeholder="Choose a budget" />
        </FieldBox>
        <FieldBox>
          <Label htmlFor="budget-chosen">Selected</Label>
          <Select defaultValue="m" id="budget-chosen" options={budgets} />
        </FieldBox>
        <FieldBox>
          <Label htmlFor="budget-invalid" required>
            Invalid
          </Label>
          <Select
            aria-describedby="budget-invalid-error"
            id="budget-invalid"
            invalid
            options={budgets}
            placeholder="Choose a budget"
          />
          <ErrorText id="budget-invalid-error">Error text</ErrorText>
        </FieldBox>
        <FieldBox>
          <Label htmlFor="budget-disabled">Disabled</Label>
          <Select defaultValue="s" disabled id="budget-disabled" options={budgets} />
        </FieldBox>
      </Usage>
      <Usage
        title="checkbox"
        use="Independent yes or no choices, and consent. Styled box; the check scales in."
      >
        <Checkbox>Not checked</Checkbox>
        <Checkbox defaultChecked>Checked</Checkbox>
        <Checkbox invalid>Invalid</Checkbox>
        <Checkbox disabled>Disabled</Checkbox>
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
          <Radio disabled name="stage">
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
        title="skip link"
        use="First element of every page; visible only on focus. Tab into this panel."
      >
        <div className="relative h-14 w-full">
          <SkipLink target="skip-demo">Skip to content</SkipLink>
          <span id="skip-demo" />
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
          <Icon className="text-link" name={name} size="lg" />
          {name}
        </li>
      ))}
    </ul>
  ),
};
