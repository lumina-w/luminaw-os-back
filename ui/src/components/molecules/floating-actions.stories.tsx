import type { Meta, StoryObj } from '@storybook/react-vite';
import { Modes } from '../story-kit';
import { FloatingActions } from './floating-actions';
import { FloatingButton } from '../atoms/floating-button';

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
