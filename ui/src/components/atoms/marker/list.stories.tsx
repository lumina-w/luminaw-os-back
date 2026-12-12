import type { Meta, StoryObj } from '@storybook/react-vite';
import { Modes } from '@/components/story-kit';
import * as A from '@/components/atoms/index';

const meta = { title: 'Atoms/List', component: A.List } satisfies Meta;
export default meta;
type Story = StoryObj;
export const Default: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <A.List>
          <li>Discovery and scope</li>
          <li>Design and build</li>
        </A.List>
      </div>
    </Modes>
  ),
};
export const Check: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <A.List marker="check">
          <li>Hosting included</li>
          <li>Monthly report</li>
        </A.List>
      </div>
    </Modes>
  ),
};
export const Diamond: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <A.List marker="diamond">
          <li>Short facts</li>
          <li>Side notes</li>
        </A.List>
      </div>
    </Modes>
  ),
};
