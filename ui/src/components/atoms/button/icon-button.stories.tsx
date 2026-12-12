import type { Meta, StoryObj } from '@storybook/react-vite';
import { Modes } from '@/components/story-kit';
import * as A from '@/components/atoms/index';

const meta = { title: 'Atoms/IconButton', component: A.IconButton } satisfies Meta;
export default meta;
type Story = StoryObj;
export const Default: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <>
          <A.IconButton icon="moon" label="Dark mode" />
          <A.IconButton icon="moon" label="Dark mode" size="lg" />
          <A.IconButton
            icon="moon"
            label="Unavailable"
            disabled
            disabledReason="Theme is set by your system"
          />
          <A.IconButton icon="moon" label="Loading" loading />
        </>
      </div>
    </Modes>
  ),
};
export const Toggle: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <>
          <A.IconButton icon="bookmark-simple" label="Save" pressed={false} pressedLabel="Saved" />
          <A.IconButton icon="bookmark-simple-fill" label="Save" pressed pressedLabel="Saved" />
        </>
      </div>
    </Modes>
  ),
};
export const Count: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <>
          <A.IconButton count={12} icon="heart" label="Likes" pressed={false} />
          <A.IconButton count={13} icon="heart-fill" label="Likes" pressed />
        </>
      </div>
    </Modes>
  ),
};
