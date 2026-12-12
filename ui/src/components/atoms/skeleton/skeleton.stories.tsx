import type { Meta, StoryObj } from '@storybook/react-vite';
import { Modes } from '@/components/story-kit';
import * as A from '@/components/atoms/index';

const meta = { title: 'Atoms/Skeleton', component: A.Skeleton } satisfies Meta;
export default meta;
type Story = StoryObj;
export const Default: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <div aria-busy="true" className="w-full">
          <A.Skeleton lines={3} />
        </div>
      </div>
    </Modes>
  ),
};
export const Block: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <div aria-busy="true" className="w-full">
          <A.Skeleton height="6rem" shape="block" />
        </div>
      </div>
    </Modes>
  ),
};
export const Circle: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <div aria-busy="true">
          <A.Skeleton shape="circle" />
        </div>
      </div>
    </Modes>
  ),
};
