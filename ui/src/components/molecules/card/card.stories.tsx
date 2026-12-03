import type { Meta, StoryObj } from '@storybook/react-vite';
import { Modes } from '@/components/story-kit';
import { Card } from '@/components/molecules/card/card';

const meta = { title: 'Molecules/Card', component: Card } satisfies Meta<typeof Card>;
export default meta;
type Story = StoryObj;
export const Default: Story = {
  render: () => (
    <Modes>
      <Card>
        <h3>Example project</h3>
        <p>A short description.</p>
      </Card>
    </Modes>
  ),
};
