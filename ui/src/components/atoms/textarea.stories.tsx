import type { Meta, StoryObj } from '@storybook/react-vite';
import { Modes } from '../story-kit';
import * as A from './index';

const meta = { title: 'Atoms/Textarea', component: A.Textarea } satisfies Meta;
export default meta;
type Story = StoryObj;
export const Default: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <A.Textarea aria-label="Message" placeholder="Message" />
      </div>
    </Modes>
  ),
};
export const Disabled: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <A.Textarea aria-label="Message" disabled disabledReason="Locked after sending" />
      </div>
    </Modes>
  ),
};
export const Invalid: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <A.Textarea aria-label="Message" invalid />
      </div>
    </Modes>
  ),
};
