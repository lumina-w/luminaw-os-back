import type { Meta, StoryObj } from '@storybook/react-vite';
import { Modes } from '../story-kit';
import { Marquee } from './marquee';

const meta = { title: 'Molecules/Marquee', component: Marquee } satisfies Meta<typeof Marquee>;
export default meta;
type Story = StoryObj;
export const Default: Story = {
  render: () => (
    <Modes>
      <Marquee
        label="Topics"
        items={['Design', 'Code', 'Security']}
        pauseLabel="Pause"
        playLabel="Play"
      />
    </Modes>
  ),
};
