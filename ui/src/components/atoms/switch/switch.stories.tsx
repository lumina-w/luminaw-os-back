import type { Meta, StoryObj } from '@storybook/react-vite';
import { Modes } from '@/components/story-kit';
import * as A from '@/components/atoms/index';

const meta = { title: 'Atoms/Switch', component: A.Switch } satisfies Meta;
export default meta;
type Story = StoryObj;
export const Default: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <>
          <A.Switch defaultChecked>Email notifications</A.Switch>
          <A.Switch>Autosave drafts</A.Switch>
          <A.Switch disabled disabledReason="Coming soon">
            Beta features
          </A.Switch>
        </>
      </div>
    </Modes>
  ),
};
