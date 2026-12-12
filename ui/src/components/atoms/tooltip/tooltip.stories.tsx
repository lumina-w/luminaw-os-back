import type { Meta, StoryObj } from '@storybook/react-vite';
import { Modes } from '@/components/story-kit';
import * as A from '@/components/atoms/index';

const meta = { title: 'Atoms/Tooltip', component: A.Tooltip } satisfies Meta;
export default meta;
type Story = StoryObj;
export const Default: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <A.Tooltip content="Takes about two minutes">
          <A.Button icon="calculator" size="md" variant="secondary">
            Quote
          </A.Button>
        </A.Tooltip>
      </div>
    </Modes>
  ),
};
export const Label: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <A.Tooltip content="Share" kind="label">
          <A.IconButton icon="share-network" label="Share" />
        </A.Tooltip>
      </div>
    </Modes>
  ),
};
export const Bottom: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <A.Tooltip content="Copy link" kind="label" placement="bottom">
          <A.IconButton icon="link" label="Copy link" />
        </A.Tooltip>
      </div>
    </Modes>
  ),
};
