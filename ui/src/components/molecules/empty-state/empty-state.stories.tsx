import type { Meta, StoryObj } from '@storybook/react-vite';
import { Modes } from '@/components/story-kit';
import { EmptyState } from '@/components/molecules/empty-state/empty-state';

const meta = { title: 'Molecules/EmptyState', component: EmptyState } satisfies Meta<
  typeof EmptyState
>;
export default meta;
type Story = StoryObj;
export const Default: Story = {
  render: () => (
    <Modes>
      <EmptyState title="No results" description="Try a different filter." />
    </Modes>
  ),
};
