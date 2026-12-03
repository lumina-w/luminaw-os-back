import type { Meta, StoryObj } from '@storybook/react-vite';
import type { ReactNode } from 'react';
import luminaWIcon from '../../assets/brands/lumina-w/icon-192.png';
import wavivalIcon from '../../assets/brands/wavival/icon-192.png';
import { Modes, Usage } from '../story-kit';
import { CodeBlock } from './code-block';
import { Figure } from './figure';
import { Logo } from './logo';
import { Meta as MetaLine } from './meta';
import { Notice } from './notice';
import { Quote } from './quote';
import { Stat } from './stat';
import { Breadcrumbs } from './breadcrumbs';
import { PageLoader } from './page-loader';
import { Tabs } from './tabs';
import { Text } from '../atoms/text';

/*
 * Molecules combine atoms into one small unit with a single job (a mark with its wordmark, a
 * figure with its caption). Bigger sections such as the navbar or the footer are organisms.
 */
const meta = { title: 'Molecules' } satisfies Meta;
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
        <Logo brand="lumina-w" product="Blog" size="sm" src={luminaWIcon} />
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

export const Quotes: Story = {
  render: () => (
    <Modes>
      <Usage title="quote: block" use="A quotation inside an article.">
        <Quote attribution="Dieter Rams">Less, but better.</Quote>
      </Usage>
      <Usage title="quote: pull" use="A line lifted from the article to stand out.">
        <Quote attribution="From the case study" variant="pull">
          We cut onboarding from <em>two weeks</em> to two days.
        </Quote>
      </Usage>
      <Usage title="quote: statement" use="Manifesto line or a client testimonial.">
        <Quote attribution="Lúmina W" variant="statement">
          Software that works for the people who use it.
        </Quote>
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
      <Usage title="code block" use="Snippets with a language or file label; dark in both themes.">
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
            { value: 'billing', label: 'Billing', content: null, disabled: true },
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
        title="page loader: brand"
        use="Lúmina W page, Blog W and Lúmina W OS: dark brand screen on first load and between pages; the mark breathes and the blue bar fills."
      >
        <LoaderFrame>
          <PageLoader active mark={luminaWIcon} />
        </LoaderFrame>
      </Usage>
      <Usage
        title="page loader: canvas"
        use="wavival.dev: the page background of the current theme with the breathing mark, between pages."
      >
        <LoaderFrame>
          <PageLoader active mark={wavivalIcon} tone="canvas" />
        </LoaderFrame>
      </Usage>
    </Modes>
  ),
};
