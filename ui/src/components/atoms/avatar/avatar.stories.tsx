import type { Meta, StoryObj } from '@storybook/react-vite';
import { Modes } from '@/components/story-kit';
import * as A from '@/components/atoms/index';
import wavivalIcon from '@/assets/brands/wavival/icon-192.png';

const meta = { title: 'Atoms/Avatar', component: A.Avatar } satisfies Meta;
export default meta;
type Story = StoryObj;
export const Default: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <A.Avatar name="Ana Torres" />
      </div>
    </Modes>
  ),
};
export const Small: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <A.Avatar name="Ana Torres" size="sm" />
      </div>
    </Modes>
  ),
};
export const Large: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <A.Avatar name="Ana Torres" size="lg" />
      </div>
    </Modes>
  ),
};
export const ExtraLarge: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <A.Avatar name="Ana Torres" size="xl" />
      </div>
    </Modes>
  ),
};

export const Image: Story = {
  render: () => (
    <Modes>
      <A.Avatar alt="Brand mark" size="lg" src={wavivalIcon} />
    </Modes>
  ),
};
