import type { Meta, StoryObj } from '@storybook/react-vite';
import { Modes } from '@/components/story-kit';
import { VisuallyHidden } from '@/components/atoms/visually-hidden/visually-hidden';

const meta = { title: 'Atoms/VisuallyHidden', component: VisuallyHidden } satisfies Meta;
export default meta;
type Story = StoryObj;

export const Default: Story = {
  render: () => (
    <Modes>
      <p>
        Visible text <VisuallyHidden>and text for screen readers</VisuallyHidden>
      </p>
    </Modes>
  ),
};
