import type { Meta, StoryObj } from '@storybook/react-vite';
import type { ReactNode } from 'react';
import { Badge, StatusBadge } from './badge';
import { Button, IconButton } from './button';
import { Chip, FilterChip } from './chip';
import { Divider } from './divider';
import { Eyebrow } from './eyebrow';
import { FloatingButton } from './floating-button';
import { Icon, iconNames } from './icon';
import { Index } from './index-number';
import { Spinner } from './spinner';
import { StatusDot } from './status-dot';
import { Heading, Text, textStyles, textTones } from './text';
import { TextLink } from './text-link';
import tokens from '../../tokens/tokens.json';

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
