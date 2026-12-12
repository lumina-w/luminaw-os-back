import type { Meta, StoryObj } from '@storybook/react-vite';
import { Modes } from '@/components/story-kit';
import * as A from '@/components/atoms/index';

const meta = { title: 'Atoms/TextLink', component: A.TextLink } satisfies Meta;
export default meta;
type Story = StoryObj;
export const Default: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <p>
          Read the <A.TextLink href="#privacy">privacy policy</A.TextLink>.
        </p>
      </div>
    </Modes>
  ),
};
export const List: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <>
          <A.TextLink href="#home" variant="list">
            Default
          </A.TextLink>
          <A.TextLink href="#current" variant="list" current>
            Current page
          </A.TextLink>
        </>
      </div>
    </Modes>
  ),
};
export const External: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <A.TextLink href="https://example.com" external>
          External link
        </A.TextLink>
      </div>
    </Modes>
  ),
};
