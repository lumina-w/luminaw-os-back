import type { Meta, StoryObj } from '@storybook/react-vite';
import { Modes } from '@/components/story-kit';
import { FileUpload } from '@/components/molecules/file-upload/file-upload';

const meta = { title: 'Molecules/FileUpload', component: FileUpload } satisfies Meta<
  typeof FileUpload
>;
export default meta;
type Story = StoryObj;
export const Default: Story = {
  render: () => (
    <Modes>
      <FileUpload label="Choose image" accept="image/*" onFiles={() => {}} />
    </Modes>
  ),
};
