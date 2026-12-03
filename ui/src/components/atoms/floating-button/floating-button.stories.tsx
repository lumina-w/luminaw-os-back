import type { Meta, StoryObj } from '@storybook/react-vite';
import { Modes } from '@/components/story-kit';
import * as A from '@/components/atoms/index';

const meta = { title: 'Atoms/FloatingButton', component: A.FloatingButton } satisfies Meta;
export default meta;
type Story = StoryObj;
export const Default: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <A.FloatingButton href="#contact" icon="logo-whatsapp" label="WhatsApp" target="_blank" />
      </div>
    </Modes>
  ),
};

export const Secondary: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <A.FloatingButton
          href="#top"
          icon="arrow-up"
          label="Back to top"
          target="_self"
          variant="secondary"
        />
      </div>
    </Modes>
  ),
};
