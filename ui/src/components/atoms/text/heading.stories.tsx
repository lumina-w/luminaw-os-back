import type { Meta, StoryObj } from '@storybook/react-vite';
import { Modes } from '@/components/story-kit';
import * as A from '@/components/atoms/index';

const meta = { title: 'Atoms/Heading', component: A.Heading } satisfies Meta;
export default meta;
type Story = StoryObj;
export const Default: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <A.Heading level={2}>Section heading</A.Heading>
      </div>
    </Modes>
  ),
};
export const Large: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <A.Heading level={1}>Page heading</A.Heading>
      </div>
    </Modes>
  ),
};
