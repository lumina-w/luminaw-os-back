import type { Meta, StoryObj } from '@storybook/react-vite';
import { Modes } from '@/components/story-kit';
import * as A from '@/components/atoms/index';

const meta = { title: 'Atoms/Select', component: A.Select } satisfies Meta;
export default meta;
type Story = StoryObj;
export const Default: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <A.Select
          aria-label="Plan"
          emptyText="No plans available"
          placeholder="Choose a plan"
          options={[
            { value: 'basic', label: 'Basic' },
            { value: 'pro', label: 'Pro' },
          ]}
        />
      </div>
    </Modes>
  ),
};
export const Selected: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <A.Select
          aria-label="Plan"
          defaultValue="basic"
          emptyText="No plans available"
          options={[
            { value: 'basic', label: 'Basic' },
            { value: 'pro', label: 'Pro' },
          ]}
        />
      </div>
    </Modes>
  ),
};
export const Disabled: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <A.Select
          aria-label="Plan"
          disabled
          disabledReason="Plan is locked"
          emptyText="No plans available"
          options={[{ value: 'basic', label: 'Basic' }]}
          placeholder="Plan is locked"
        />
      </div>
    </Modes>
  ),
};
export const NoOptionsAvailable: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <A.Select
          aria-label="Plan"
          emptyText="No plans available"
          options={[
            { value: 'basic', label: 'Basic', disabled: true, disabledReason: 'Already assigned' },
            { value: 'pro', label: 'Pro', disabled: true, disabledReason: 'Coming soon' },
          ]}
          placeholder="Choose a plan"
        />
      </div>
    </Modes>
  ),
};
export const Invalid: Story = {
  render: () => (
    <Modes>
      <div className="grid max-w-sm gap-2">
        <A.Select
          aria-describedby="plan-error"
          aria-label="Plan"
          emptyText="No plans available"
          invalid
          options={[{ value: 'basic', label: 'Basic' }]}
          placeholder="Choose a plan"
        />
        <A.ErrorText id="plan-error">Choose a plan to continue.</A.ErrorText>
      </div>
    </Modes>
  ),
};
