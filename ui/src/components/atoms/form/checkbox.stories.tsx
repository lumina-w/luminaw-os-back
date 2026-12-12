import type { Meta, StoryObj } from '@storybook/react-vite';
import { Modes } from '@/components/story-kit';
import * as A from '@/components/atoms/index';

const meta = { title: 'Atoms/Checkbox', component: A.Checkbox } satisfies Meta;
export default meta;
type Story = StoryObj;
export const Default: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <A.Checkbox>Not checked</A.Checkbox>
      </div>
    </Modes>
  ),
};
export const Checked: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <A.Checkbox defaultChecked>Checked</A.Checkbox>
      </div>
    </Modes>
  ),
};
export const Invalid: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <A.Checkbox invalid>Invalid</A.Checkbox>
      </div>
    </Modes>
  ),
};
export const Disabled: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <A.Checkbox disabled disabledReason="Required by the terms">
          Disabled
        </A.Checkbox>
      </div>
    </Modes>
  ),
};
