import type { Meta, StoryObj } from '@storybook/react-vite';
import { Modes } from '@/components/story-kit';
import { SectionHeader } from '@/components/molecules/section-header/section-header';

const meta = { title: 'Molecules/SectionHeader', component: SectionHeader } satisfies Meta<
  typeof SectionHeader
>;
export default meta;
type Story = StoryObj;
export const Default: Story = {
  render: () => (
    <Modes>
      <SectionHeader index={1} label="Services" title="Useful software" intro="Built for people." />
    </Modes>
  ),
};

export const WithoutIndex: Story = {
  render: () => (
    <Modes>
      <SectionHeader label="Services" title="Useful software" />
    </Modes>
  ),
};

export const WithIntroduction: Story = {
  render: () => (
    <Modes>
      <SectionHeader
        index={2}
        label="Work"
        title="Selected projects"
        intro="A selection of recent work."
      />
    </Modes>
  ),
};
