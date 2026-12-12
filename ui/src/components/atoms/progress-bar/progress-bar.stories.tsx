import type { Meta, StoryObj } from '@storybook/react-vite';
import { Modes } from '@/components/story-kit';
import * as A from '@/components/atoms/index';

const meta = { title: 'Atoms/ProgressBar', component: A.ProgressBar } satisfies Meta;
export default meta;
type Story = StoryObj;
export const Default: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <div className="w-full">
          <A.ProgressBar label="Reading progress" value={0} />
        </div>
      </div>
    </Modes>
  ),
};
export const Progress: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <div className="w-full">
          <A.ProgressBar label="Reading progress" value={40} />
        </div>
      </div>
    </Modes>
  ),
};
export const Complete: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <div className="w-full">
          <A.ProgressBar label="Loading" value={100} />
        </div>
      </div>
    </Modes>
  ),
};
