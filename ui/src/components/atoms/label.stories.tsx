import type { Meta, StoryObj } from '@storybook/react-vite';
import { Modes } from '../story-kit';
import * as A from './index';

const meta = { title: 'Atoms/Label', component: A.Label } satisfies Meta;
export default meta;
type Story = StoryObj;
export const Default: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <A.Label htmlFor="label-example">Name</A.Label>
      </div>
    </Modes>
  ),
};
export const Required: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <A.Label htmlFor="label-required" required>
          Name
        </A.Label>
      </div>
    </Modes>
  ),
};
export const Optional: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <A.Label htmlFor="label-optional" optionalText="Optional">
          Name
        </A.Label>
      </div>
    </Modes>
  ),
};
