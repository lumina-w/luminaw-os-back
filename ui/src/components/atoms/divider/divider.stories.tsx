import type { Meta, StoryObj } from '@storybook/react-vite';
import { Modes } from '@/components/story-kit';
import * as A from '@/components/atoms/index';

const meta = { title: 'Atoms/Divider', component: A.Divider } satisfies Meta;
export default meta;
type Story = StoryObj;
export const Default: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <div className="w-full">
          <A.Divider />
        </div>
      </div>
    </Modes>
  ),
};
export const Strong: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <div className="w-full">
          <A.Divider variant="strong" />
        </div>
      </div>
    </Modes>
  ),
};
export const Labelled: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <div className="w-full">
          <A.Divider>Or</A.Divider>
        </div>
      </div>
    </Modes>
  ),
};
