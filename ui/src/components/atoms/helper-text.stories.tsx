import type { Meta, StoryObj } from '@storybook/react-vite';
import { Modes } from '../story-kit';
import * as A from './index';

const meta = { title: 'Atoms/HelperText', component: A.HelperText } satisfies Meta;
export default meta;
type Story = StoryObj;
export const Default: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <A.HelperText id="helper-example">Helpful information</A.HelperText>
      </div>
    </Modes>
  ),
};
