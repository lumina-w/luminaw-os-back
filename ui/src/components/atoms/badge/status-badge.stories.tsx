import type { Meta, StoryObj } from '@storybook/react-vite';
import { Modes } from '@/components/story-kit';
import * as A from '@/components/atoms/index';

const meta = { title: 'Atoms/StatusBadge', component: A.StatusBadge } satisfies Meta;
export default meta;
type Story = StoryObj;
export const Default: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <A.StatusBadge>Success</A.StatusBadge>
      </div>
    </Modes>
  ),
};
export const Neutral: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <A.StatusBadge tone="neutral">Neutral</A.StatusBadge>
      </div>
    </Modes>
  ),
};
export const Info: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <A.StatusBadge tone="info">Info</A.StatusBadge>
      </div>
    </Modes>
  ),
};
export const Warning: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <A.StatusBadge tone="warning">Warning</A.StatusBadge>
      </div>
    </Modes>
  ),
};
export const Danger: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <A.StatusBadge tone="danger">Danger</A.StatusBadge>
      </div>
    </Modes>
  ),
};
