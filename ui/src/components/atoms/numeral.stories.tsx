import type { Meta, StoryObj } from '@storybook/react-vite';
import { Modes } from '../story-kit';
import * as A from './index';

const meta = { title: 'Atoms/Numeral', component: A.Numeral } satisfies Meta;
export default meta;
type Story = StoryObj;
export const Default: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <div className="relative h-24 w-32">
          <A.Numeral value={1} />
        </div>
      </div>
    </Modes>
  ),
};
