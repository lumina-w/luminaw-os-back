import type { Meta, StoryObj } from '@storybook/react-vite';
import { Modes } from '@/components/story-kit';
import { ReadingProgress } from '@/components/organisms/reading-progress/reading-progress';

const meta = { title: 'Organisms/ReadingProgress', component: ReadingProgress } satisfies Meta<
  typeof ReadingProgress
>;
export default meta;
type Story = StoryObj;

/** The reading bar fixed to the top of the page; it fills as the article scrolls. */
export const Default: Story = {
  render: () => (
    <Modes stacked>
      <ReadingProgress label="Progreso de lectura" />
    </Modes>
  ),
};
