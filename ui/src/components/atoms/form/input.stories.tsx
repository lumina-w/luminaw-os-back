import type { Meta, StoryObj } from '@storybook/react-vite';
import { Modes } from '@/components/story-kit';
import * as A from '@/components/atoms/index';

const meta = { title: 'Atoms/Input', component: A.Input } satisfies Meta;
export default meta;
type Story = StoryObj;
export const Default: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <A.Input aria-label="Name" placeholder="Name" />
      </div>
    </Modes>
  ),
};
export const Filled: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <A.Input aria-label="Name" defaultValue="Jane Smith" />
      </div>
    </Modes>
  ),
};
export const Invalid: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <A.Input aria-label="Email" defaultValue="name@" invalid />
      </div>
    </Modes>
  ),
};
export const Disabled: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <A.Input
          aria-label="Name"
          defaultValue="Disabled"
          disabled
          disabledReason="Set by your account"
        />
      </div>
    </Modes>
  ),
};
