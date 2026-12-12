import type { Meta, StoryObj } from '@storybook/react-vite';
import { Modes } from '@/components/story-kit';
import * as A from '@/components/atoms/index';

const meta = { title: 'Atoms/Slider', component: A.Slider } satisfies Meta;
export default meta;
type Story = StoryObj;
export const Default: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <div className="w-full">
          <A.Slider aria-label="Team size" defaultValue={4} max={20} min={1} showValue />
        </div>
      </div>
    </Modes>
  ),
};
export const Disabled: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <div className="w-full">
          <A.Slider
            aria-label="Volume"
            defaultValue={30}
            disabled
            disabledReason="Muted by the system"
          />
        </div>
      </div>
    </Modes>
  ),
};
