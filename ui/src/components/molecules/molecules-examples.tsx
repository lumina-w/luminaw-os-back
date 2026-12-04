import type { Meta, StoryObj } from '@storybook/react-vite';
import type { ReactNode } from 'react';
import luminaWIcon from '@/assets/brands/lumina-w/icon-192.png';
import wavivalIcon from '@/assets/brands/wavival/icon-192.png';
import { Modes, Usage } from '@/components/story-kit';
import { CodeBlock } from '@/components/molecules/code-block/code-block';
import { Figure } from '@/components/molecules/figure/figure';
import { Logo } from '@/components/molecules/logo/logo';
import { Meta as MetaLine } from '@/components/molecules/meta/meta';
import { Notice } from '@/components/molecules/notice/notice';
import { Stat } from '@/components/molecules/stat/stat';
import { Breadcrumbs } from '@/components/molecules/breadcrumbs/breadcrumbs';
import { PageLoader } from '@/components/molecules/page-loader/page-loader';
import { Tabs } from '@/components/molecules/tabs/tabs';
import { Text } from '@/components/atoms/text/text';
import { Button } from '@/components/atoms/button/button';
import { DropdownMenu } from '@/components/molecules/dropdown-menu/dropdown-menu';
import { SegmentedFilter } from '@/components/molecules/segmented-filter/segmented-filter';
import { Accordion, Disclosure } from '@/components/molecules/disclosure/disclosure';

/*
 * Molecules combine atoms into one small unit with a single job (a mark with its wordmark, a
 * figure with its caption). Bigger sections such as the navbar or the footer are organisms.
 */
const meta = { title: 'Molecules/Overview' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const Logos: Story = {
  render: () => (
    <Modes>
      <Usage
        title="logo"
        use="Mark plus wordmark in headers and footers. Blog W and Lúmina W OS add their product after the divider."
      >
        <Logo brand="wavival" src={wavivalIcon} />
        <Logo brand="lumina-w" src={luminaWIcon} />
        <Logo
          brand="lumina-w"
          product={
            <Button href="#blog" variant="tertiary">
              Blog
            </Button>
          }
          size="sm"
          src={luminaWIcon}
        />
        <Logo
          brand="lumina-w"
          product={
            <Button href="#os" variant="tertiary">
              OS
            </Button>
          }
          size="sm"
          src={luminaWIcon}
        />
      </Usage>
    </Modes>
  ),
};

export const MetaLines: Story = {
  render: () => (
    <Modes>
      <Usage
        title="meta"
        use="Date, reading time and author of a post or card, separated by markers."
      >
        <MetaLine
          items={[
            { id: 'date', children: 'May 4, 2026' },
            { id: 'time', children: '6 min read', icon: 'clock' },
            { id: 'author', children: 'Ana Torres' },
          ]}
        />
      </Usage>
    </Modes>
  ),
};

export const Figures: Story = {
  render: () => (
    <Modes>
      <Usage
        title="figure"
        use="Image with an optional caption; blue bar for portraits and featured shots."
      >
        <div className="w-40">
          <Figure accentBar alt="wavival mark" caption="Fig. 01" ratio="4/5" src={wavivalIcon} />
        </div>
        <div className="w-56">
          <Figure alt="Lúmina W mark" caption="Social card ratio" ratio="og" src={luminaWIcon} />
        </div>
      </Usage>
    </Modes>
  ),
};

export const CodeBlocks: Story = {
  render: () => (
    <Modes>
      <Usage
        title="code block"
        use="Snippets with a language or file label; dark in both themes. The copy button turns into a check named Copied for two seconds."
      >
        <CodeBlock label="bash">{'pnpm install\npnpm run build'}</CodeBlock>
      </Usage>
    </Modes>
  ),
};

export const Notices: Story = {
  render: () => (
    <Modes>
      {(
        [
          ['info', 'Draft', 'Editorial callouts and neutral information.'],
          ['success', 'Message sent', 'The outcome of a completed form.'],
          ['warning', 'Payment pending', 'Something needs attention soon.'],
          ['danger', 'Payment declined', 'An error; announced when it appears.'],
          ['neutral', 'Legal note', 'Legal examples and side notes.'],
        ] as const
      ).map(([tone, title, use]) => (
        <Usage key={tone} title={`notice: ${tone}`} use={use}>
          <Notice className="w-full" title={title} tone={tone}>
            We will reply within one business day.
          </Notice>
        </Usage>
      ))}
    </Modes>
  ),
};

export const Stats: Story = {
  render: () => (
    <Modes>
      <Usage title="stat" use="A figure that matters: landing results, dashboard KPIs.">
        <Stat label="Projects delivered" note="Since 2021" size="lg" value="48" />
        <Stat
          label="Monthly revenue"
          trend={{ direction: 'up', children: '12% more than May' }}
          value="$8.2M"
        />
        <Stat
          label="Churn"
          size="sm"
          trend={{ direction: 'down', children: '3% less', positive: true }}
          value="2%"
        />
        <Stat
          label="Response time"
          size="sm"
          trend={{ direction: 'up', children: '40 ms slower', positive: false }}
          value="320 ms"
        />
      </Usage>
    </Modes>
  ),
};

export const BreadcrumbTrails: Story = {
  render: () => (
    <Modes>
      <Usage
        title="breadcrumbs"
        use="Path to the current page above its title: blog posts, OS settings. The last item is the current page and is not a link."
      >
        <Breadcrumbs
          items={[
            { label: 'Home', href: '#home' },
            { label: 'Blog', href: '#blog' },
            { label: 'Design systems' },
          ]}
        />
        <Breadcrumbs
          items={[
            { label: 'Settings', href: '#settings' },
            { label: 'Security', href: '#security' },
            { label: 'Two-step sign in' },
          ]}
        />
      </Usage>
    </Modes>
  ),
};

export const TabSets: Story = {
  render: () => (
    <Modes>
      <Usage
        title="tabs"
        use="Panels of one view: settings sections, code and preview, posts and comments. The brand blue bar marks the selected tab; arrows, Home and End move between tabs."
      >
        <Tabs
          className="w-full"
          items={[
            {
              value: 'profile',
              label: 'Profile',
              icon: 'user',
              content: <Text variant="body-sm">Name, photo and bio.</Text>,
            },
            {
              value: 'security',
              label: 'Security',
              icon: 'shield-check',
              content: <Text variant="body-sm">Password and two-step sign in.</Text>,
            },
            {
              value: 'alerts',
              label: 'Notifications',
              icon: 'bell',
              content: <Text variant="body-sm">Email and push alerts.</Text>,
            },
            {
              value: 'billing',
              label: 'Billing',
              icon: 'user',
              content: null,
              disabled: true,
              disabledReason: 'Only owners can see billing',
            },
          ]}
          label="Account settings"
        />
      </Usage>
    </Modes>
  ),
};

/* A transformed parent keeps the fixed loader inside its preview box. */
function LoaderFrame({ children }: { children: ReactNode }) {
  return (
    <div className="relative h-48 w-full overflow-hidden border border-border [transform:translateZ(0)]">
      {children}
    </div>
  );
}

export const PageLoaders: Story = {
  render: () => (
    <Modes>
      <Usage
        title="page loader: Lúmina W"
        use="A breathing mark and loading bar on the current theme's background."
      >
        <LoaderFrame>
          <PageLoader active mark={luminaWIcon} />
        </LoaderFrame>
      </Usage>
      <Usage
        title="page loader: wavival"
        use="A breathing mark and loading bar on the current theme's background."
      >
        <LoaderFrame>
          <PageLoader active mark={wavivalIcon} />
        </LoaderFrame>
      </Usage>
    </Modes>
  ),
};

export const DropdownMenus: Story = {
  render: () => (
    <Modes>
      <Usage
        title="dropdown menu"
        use="A button that opens a short list of actions: post actions in Blog W, the account menu, row actions in the OS. The list fades and slides in and out. Destructive items are red and go last."
      >
        <DropdownMenu
          icon="pencil-simple"
          items={[
            { label: 'Edit', icon: 'pencil-simple' },
            { label: 'Copy link', icon: 'link' },
            {
              label: 'Share',
              icon: 'share-network',
              disabled: true,
              disabledReason: 'Publish the post to share it',
            },
            { label: 'Delete', icon: 'x', danger: true },
          ]}
          label="Post"
        />
        <DropdownMenu
          align="end"
          icon="user"
          items={[
            { label: 'Profile', icon: 'user', href: '#profile' },
            { label: 'Sign out', icon: 'sign-out', danger: true },
          ]}
          label="Account"
          variant="secondary"
        />
      </Usage>
    </Modes>
  ),
};

export const SegmentedFilters: Story = {
  render: () => (
    <Modes>
      <Usage
        title="segmented filter"
        use="Two to five joined options where exactly one is on: list or grid view, all, open or closed. The chosen one fills brand blue; arrows move the choice."
      >
        <SegmentedFilter
          label="Status"
          options={[
            { value: 'all', label: 'All' },
            { value: 'open', label: 'Open' },
            { value: 'closed', label: 'Closed' },
          ]}
        />
        <SegmentedFilter
          defaultValue="grid"
          label="View"
          options={[
            { value: 'list', label: 'List', icon: 'list-bullets', iconOnly: true },
            { value: 'grid', label: 'Grid', icon: 'squares-four', iconOnly: true },
          ]}
        />
      </Usage>
    </Modes>
  ),
};

export const Disclosures: Story = {
  render: () => (
    <Modes>
      <Usage
        title="disclosure"
        use="Single collapsible section for technical details, part breakdowns or optional notes. Optional meta sits before the caret."
      >
        <Disclosure defaultOpen meta="3 files" summary="Token build output">
          Generates CSS custom properties, typography helpers and typed icon data from the token
          source.
        </Disclosure>
      </Usage>
    </Modes>
  ),
};

export const Accordions: Story = {
  render: () => (
    <Modes>
      <Usage
        title="accordion: faq"
        use="Stacked disclosures with hairline dividers. Single-open mode closes siblings automatically; plus rotates 45deg when open."
      >
        <Accordion
          defaultValue="q1"
          headingLevel={3}
          indicator="plus"
          items={[
            {
              id: 'q1',
              summary: 'How long does a typical build take?',
              content:
                'Most marketing sites ship in two to four weeks; product interfaces are scoped by milestone.',
            },
            {
              id: 'q2',
              summary: 'Do we keep ownership of the repository?',
              content:
                'Yes. Everything lives in your organization repository from day one with full commit history.',
            },
            {
              id: 'q3',
              summary: 'Can we start with an audit first?',
              content:
                'We run a focused architecture and accessibility audit before committing to a full rebuild.',
            },
          ]}
        />
      </Usage>
    </Modes>
  ),
};
