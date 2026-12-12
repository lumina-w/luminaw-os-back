import type { Meta, StoryObj } from '@storybook/react-vite';
import { Modes } from '@/components/story-kit';
import { Bento } from '@/components/molecules/bento/bento';

const meta = { title: 'Molecules/Bento', component: Bento } satisfies Meta<typeof Bento>;
export default meta;
type Story = StoryObj;
export const Default: Story = {
  render: () => (
    <Modes>
      <Bento>
        <div>One</div>
        <div>Two</div>
      </Bento>
    </Modes>
  ),
};
