import type { Meta, StoryObj } from '@storybook/react-vite';
import { Modes } from '@/components/story-kit';
import { ProjectActions } from '@/components/molecules/project-brief/project-brief';

const meta = { title: 'Molecules/ProjectActions', component: ProjectActions } satisfies Meta<
  typeof ProjectActions
>;
export default meta;
type Story = StoryObj;
export const Default: Story = {
  render: () => (
    <Modes>
      <ProjectActions actions={[{ href: '/project', label: 'Read the case' }]} />
    </Modes>
  ),
};
