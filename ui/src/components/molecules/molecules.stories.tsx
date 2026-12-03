import type { Meta, StoryObj } from '@storybook/react-vite';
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
