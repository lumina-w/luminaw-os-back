import type { Meta, StoryObj } from '@storybook/react-vite';
import { Modes } from '@/components/story-kit';
import { Byline } from '@/components/molecules/byline/byline';

const meta = { title: 'Molecules/Byline', component: Byline } satisfies Meta<typeof Byline>;
export default meta;
type Story = StoryObj;
export const Default: Story = {
  render: () => (
    <Modes>
      <Byline name="Ana Torres" href="/author" meta="6 min read" />
    </Modes>
  ),
};
