import type { Meta, StoryObj } from '@storybook/react-vite';
import { Modes } from '@/components/story-kit';
import * as A from '@/components/atoms/index';

const meta = { title: 'Atoms/Marker', component: A.Marker } satisfies Meta;
export default meta;
type Story = StoryObj;
export const Default: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <A.Marker />
      </div>
    </Modes>
  ),
};
export const Dot: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <A.Marker shape="dot" size="md" tone="accent" />
      </div>
    </Modes>
  ),
};
export const Dash: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <A.Marker shape="dash" size="md" tone="accent" />
      </div>
    </Modes>
  ),
};
