import type { Meta, StoryObj } from '@storybook/react-vite';
import { Modes } from '@/components/story-kit';
import * as A from '@/components/atoms/index';

const meta = { title: 'Atoms/Text', component: A.Text } satisfies Meta;
export default meta;
type Story = StoryObj;
export const Default: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <A.Text>Default copy and headings.</A.Text>
      </div>
    </Modes>
  ),
};
export const Secondary: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <A.Text tone="secondary">Supporting copy and metadata.</A.Text>
      </div>
    </Modes>
  ),
};
export const Link: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <A.Text tone="link">Highlighted words</A.Text>
      </div>
    </Modes>
  ),
};

export const Display2xl: Story = {
  render: () => (
    <Modes>
      <A.Text variant="display-2xl">Lúmina W</A.Text>
    </Modes>
  ),
};

export const DisplayXl: Story = {
  render: () => (
    <Modes>
      <A.Text variant="display-xl">Lúmina W</A.Text>
    </Modes>
  ),
};

export const DisplayLg: Story = {
  render: () => (
    <Modes>
      <A.Text variant="display-lg">Lúmina W</A.Text>
    </Modes>
  ),
};

export const DisplayMd: Story = {
  render: () => (
    <Modes>
      <A.Text variant="display-md">Lúmina W</A.Text>
    </Modes>
  ),
};

export const DisplaySm: Story = {
  render: () => (
    <Modes>
      <A.Text variant="display-sm">Lúmina W</A.Text>
    </Modes>
  ),
};

export const HeadingXl: Story = {
  render: () => (
    <Modes>
      <A.Text variant="heading-xl">Lúmina W</A.Text>
    </Modes>
  ),
};

export const HeadingLg: Story = {
  render: () => (
    <Modes>
      <A.Text variant="heading-lg">Lúmina W</A.Text>
    </Modes>
  ),
};

export const HeadingMd: Story = {
  render: () => (
    <Modes>
      <A.Text variant="heading-md">Lúmina W</A.Text>
    </Modes>
  ),
};

export const HeadingSm: Story = {
  render: () => (
    <Modes>
      <A.Text variant="heading-sm">Lúmina W</A.Text>
    </Modes>
  ),
};

export const HeadingXs: Story = {
  render: () => (
    <Modes>
      <A.Text variant="heading-xs">Lúmina W</A.Text>
    </Modes>
  ),
};

export const Lead: Story = {
  render: () => (
    <Modes>
      <A.Text variant="lead">Lúmina W</A.Text>
    </Modes>
  ),
};

export const BodyLg: Story = {
  render: () => (
    <Modes>
      <A.Text variant="body-lg">Lúmina W</A.Text>
    </Modes>
  ),
};

export const BodySm: Story = {
  render: () => (
    <Modes>
      <A.Text variant="body-sm">Lúmina W</A.Text>
    </Modes>
  ),
};

export const Caption: Story = {
  render: () => (
    <Modes>
      <A.Text variant="caption">Lúmina W</A.Text>
    </Modes>
  ),
};

export const CaptionSm: Story = {
  render: () => (
    <Modes>
      <A.Text variant="caption-sm">Lúmina W</A.Text>
    </Modes>
  ),
};

export const LabelMd: Story = {
  render: () => (
    <Modes>
      <A.Text variant="label-md">Lúmina W</A.Text>
    </Modes>
  ),
};

export const LabelSm: Story = {
  render: () => (
    <Modes>
      <A.Text variant="label-sm">Lúmina W</A.Text>
    </Modes>
  ),
};

export const Index: Story = {
  render: () => (
    <Modes>
      <A.Text variant="index">Lúmina W</A.Text>
    </Modes>
  ),
};

export const Chip: Story = {
  render: () => (
    <Modes>
      <A.Text variant="chip">Lúmina W</A.Text>
    </Modes>
  ),
};

export const Status: Story = {
  render: () => (
    <Modes>
      <A.Text variant="status">Lúmina W</A.Text>
    </Modes>
  ),
};

export const Button: Story = {
  render: () => (
    <Modes>
      <A.Text variant="button">Lúmina W</A.Text>
    </Modes>
  ),
};

export const ButtonSm: Story = {
  render: () => (
    <Modes>
      <A.Text variant="button-sm">Lúmina W</A.Text>
    </Modes>
  ),
};

export const Code: Story = {
  render: () => (
    <Modes>
      <A.Text variant="code">Lúmina W</A.Text>
    </Modes>
  ),
};

export const QuoteLg: Story = {
  render: () => (
    <Modes>
      <A.Text variant="quote-lg">Lúmina W</A.Text>
    </Modes>
  ),
};

export const QuoteMd: Story = {
  render: () => (
    <Modes>
      <A.Text variant="quote-md">Lúmina W</A.Text>
    </Modes>
  ),
};

export const QuoteSm: Story = {
  render: () => (
    <Modes>
      <A.Text variant="quote-sm">Lúmina W</A.Text>
    </Modes>
  ),
};

export const StatLg: Story = {
  render: () => (
    <Modes>
      <A.Text variant="stat-lg">Lúmina W</A.Text>
    </Modes>
  ),
};

export const StatMd: Story = {
  render: () => (
    <Modes>
      <A.Text variant="stat-md">Lúmina W</A.Text>
    </Modes>
  ),
};

export const StatSm: Story = {
  render: () => (
    <Modes>
      <A.Text variant="stat-sm">Lúmina W</A.Text>
    </Modes>
  ),
};

export const Numeral: Story = {
  render: () => (
    <Modes>
      <A.Text variant="numeral">Lúmina W</A.Text>
    </Modes>
  ),
};

export const Nav: Story = {
  render: () => (
    <Modes>
      <A.Text variant="nav">Lúmina W</A.Text>
    </Modes>
  ),
};

export const MetaStyle: Story = {
  render: () => (
    <Modes>
      <A.Text variant="meta">Lúmina W</A.Text>
    </Modes>
  ),
};

export const ToneAccent: Story = {
  render: () => (
    <Modes>
      <A.Text tone="accent">Accent</A.Text>
    </Modes>
  ),
};

export const ToneSuccess: Story = {
  render: () => (
    <Modes>
      <A.Text tone="success">Success</A.Text>
    </Modes>
  ),
};

export const ToneWarning: Story = {
  render: () => (
    <Modes>
      <A.Text tone="warning">Warning</A.Text>
    </Modes>
  ),
};

export const ToneDanger: Story = {
  render: () => (
    <Modes>
      <A.Text tone="danger">Danger</A.Text>
    </Modes>
  ),
};

export const ToneInfo: Story = {
  render: () => (
    <Modes>
      <A.Text tone="info">Info</A.Text>
    </Modes>
  ),
};

export const ToneInverse: Story = {
  render: () => (
    <Modes>
      <div className="bg-inverse p-4">
        <A.Text tone="inverse">Inverse</A.Text>
      </div>
    </Modes>
  ),
};

export const ToneOnAction: Story = {
  render: () => (
    <Modes>
      <div className="bg-action p-4">
        <A.Text tone="on-action">On action</A.Text>
      </div>
    </Modes>
  ),
};
