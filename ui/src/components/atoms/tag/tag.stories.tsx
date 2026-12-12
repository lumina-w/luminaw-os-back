import type { Meta, StoryObj } from '@storybook/react-vite';
import { Modes } from '@/components/story-kit';
import * as A from '@/components/atoms/index';

const meta = { title: 'Atoms/Tag', component: A.Tag } satisfies Meta;
export default meta;
type Story = StoryObj;
export const Default: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <>
          <A.Tag href="#ai">AI</A.Tag>
          <A.Tag current href="#security">
            Security
          </A.Tag>
        </>
      </div>
    </Modes>
  ),
};
export const Ghost: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <A.Tag href="#web" variant="ghost">
          Web
        </A.Tag>
      </div>
    </Modes>
  ),
};
