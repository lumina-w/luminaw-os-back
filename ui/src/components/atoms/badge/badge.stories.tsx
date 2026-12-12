import type { Meta, StoryObj } from '@storybook/react-vite';
import { Modes } from '@/components/story-kit';
import * as A from '@/components/atoms/index';

const meta = { title: 'Atoms/Badge', component: A.Badge } satisfies Meta;
export default meta;
type Story = StoryObj;
export const Default: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <A.Badge>Solid</A.Badge>
      </div>
    </Modes>
  ),
};
export const Outline: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <A.Badge variant="outline">Outline</A.Badge>
      </div>
    </Modes>
  ),
};
export const Subtle: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <A.Badge variant="subtle">Subtle</A.Badge>
      </div>
    </Modes>
  ),
};
