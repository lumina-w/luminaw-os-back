import type { Meta } from '@storybook/react-vite';
import { Stat } from '@/components/molecules/stat/stat';
import { Modes } from '@/components/story-kit';

const meta = { title: 'Molecules/Stat', component: Stat } satisfies Meta;
export default meta;
export const Default = {
  render: () => (
    <Modes>
      <Stat label="Projects delivered" note="Since 2021" value="48" />
    </Modes>
  ),
};

export const Positive = {
  render: () => (
    <Modes>
      <Stat
        label="Monthly revenue"
        trend={{ direction: 'up', children: '12% more than May' }}
        value="$8.2M"
      />
    </Modes>
  ),
};

export const Negative = {
  render: () => (
    <Modes>
      <Stat
        label="Response time"
        trend={{ direction: 'up', children: '40 ms slower', positive: false }}
        value="320 ms"
      />
    </Modes>
  ),
};
