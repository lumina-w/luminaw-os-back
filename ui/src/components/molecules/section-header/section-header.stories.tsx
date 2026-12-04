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
      <SectionHeader
        index={1}
        label="Services"
        title="Example section"
        intro="A short introduction."
      />
    </Modes>
  ),
};

export const WithoutIndex: Story = {
  render: () => (
    <Modes>
      <SectionHeader label="Services" title="Example section" />
    </Modes>
  ),
};
