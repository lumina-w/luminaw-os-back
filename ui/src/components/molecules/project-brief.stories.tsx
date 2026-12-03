import type { Meta, StoryObj } from '@storybook/react-vite';
import { Modes } from '../story-kit';
import { ProjectBrief } from './project-brief';

const meta = { title: 'Molecules/ProjectBrief', component: ProjectBrief } satisfies Meta<
  typeof ProjectBrief
>;
export default meta;
type Story = StoryObj;
export const Default: Story = {
  render: () => (
    <Modes>
      <ProjectBrief
        items={[
          { id: 'problem', label: 'Problem', content: 'A scattered workflow.' },
          { id: 'solution', label: 'Solution', content: 'One shared workspace.' },
        ]}
      />
    </Modes>
  ),
};
