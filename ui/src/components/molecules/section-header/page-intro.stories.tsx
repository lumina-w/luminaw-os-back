import type { Meta, StoryObj } from '@storybook/react-vite';
import { Modes } from '@/components/story-kit';
import { PageIntro } from '@/components/molecules/section-header/section-header';

const meta = { title: 'Molecules/PageIntro', component: PageIntro } satisfies Meta<
  typeof PageIntro
>;
export default meta;
type Story = StoryObj;
export const Default: Story = {
  render: () => (
    <Modes>
      <PageIntro eyebrow="About" title="Hello there">
        <p>A short introduction.</p>
      </PageIntro>
    </Modes>
  ),
};
