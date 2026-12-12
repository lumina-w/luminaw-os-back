import type { Meta, StoryObj } from '@storybook/react-vite';
import { Modes } from '@/components/story-kit';
import { FloatingActions } from '@/components/molecules/floating-actions/floating-actions';
import { FloatingButton } from '@/components/atoms/floating-button/floating-button';

const meta = { title: 'Molecules/FloatingActions', component: FloatingActions } satisfies Meta<
  typeof FloatingActions
>;
export default meta;
type Story = StoryObj;
export const Default: Story = {
  render: () => (
    <Modes>
      <div className="flex justify-center">
        <FloatingActions label="Quick actions" className="static">
          <FloatingButton
            href="https://example.com/help"
            icon="article"
            label="Help"
            target="_blank"
            variant="secondary"
          />
          <FloatingButton
            href="https://example.com"
            icon="chat-circle"
            label="Contact"
            target="_blank"
          />
        </FloatingActions>
      </div>
    </Modes>
  ),
};
