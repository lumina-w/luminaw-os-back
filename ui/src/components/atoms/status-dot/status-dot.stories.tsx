import type { Meta, StoryObj } from '@storybook/react-vite';
import { Modes } from '@/components/story-kit';
import * as A from '@/components/atoms/index';

const meta = { title: 'Atoms/StatusDot', component: A.StatusDot } satisfies Meta;
export default meta;
type Story = StoryObj;
export const Default: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <A.StatusDot>Success</A.StatusDot>
      </div>
    </Modes>
  ),
};
export const Neutral: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <A.StatusDot tone="neutral">Neutral</A.StatusDot>
      </div>
    </Modes>
  ),
};
export const Info: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <A.StatusDot tone="info">Info</A.StatusDot>
      </div>
    </Modes>
  ),
};
export const Warning: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <A.StatusDot tone="warning">Warning</A.StatusDot>
      </div>
    </Modes>
  ),
};
export const Danger: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <A.StatusDot tone="danger">Danger</A.StatusDot>
      </div>
    </Modes>
  ),
};
