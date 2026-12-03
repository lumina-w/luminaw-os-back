import type { Meta, StoryObj } from '@storybook/react-vite';
import { Modes } from '../story-kit';
import { FileUpload } from './file-upload';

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
