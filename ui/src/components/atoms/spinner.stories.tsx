import type { Meta, StoryObj } from '@storybook/react-vite';
import { Modes } from '../story-kit';
import * as A from './index';

const meta = { title: 'Atoms/Spinner', component: A.Spinner } satisfies Meta;
export default meta;
type Story = StoryObj;
export const Default: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <A.Spinner label="Loading" />
      </div>
    </Modes>
  ),
};
export const Small: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <A.Spinner size="sm" label="Loading" />
      </div>
    </Modes>
  ),
};
export const Large: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <A.Spinner size="lg" label="Loading" />
      </div>
    </Modes>
  ),
};
