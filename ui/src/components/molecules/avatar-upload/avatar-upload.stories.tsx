import type { Meta, StoryObj } from '@storybook/react-vite';
import { Modes } from '@/components/story-kit';
import * as M from '@/components/molecules/index';

const meta = { title: 'Molecules/AvatarUpload', component: M.AvatarUpload } satisfies Meta;
export default meta;
type Story = StoryObj;
export const Default: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <M.AvatarUpload
          name="Ana Torres"
          size="xl"
          uploadLabel="Change profile photo"
          onFiles={() => undefined}
        />
      </div>
    </Modes>
  ),
};
export const Busy: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <M.AvatarUpload
          name="Ana Torres"
          size="xl"
          uploadLabel="Uploading photo"
          onFiles={() => undefined}
          busy
        />
      </div>
    </Modes>
  ),
};
