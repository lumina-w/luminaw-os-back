import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { Modes } from '@/components/story-kit';
import { Button } from '@/components/atoms/button/button';
import { Dialog } from '@/components/molecules/dialog/dialog';

const meta = { title: 'Molecules/Dialog', component: Dialog } satisfies Meta;
export default meta;
type Story = StoryObj;
function Example() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button icon="plus" onClick={() => setOpen(true)}>
        Open dialog
      </Button>
      <Dialog open={open} title="Details" onClose={() => setOpen(false)}>
        <p>Dialog content.</p>
        <Button icon="x" variant="ghost" onClick={() => setOpen(false)}>
          Close
        </Button>
      </Dialog>
    </>
  );
}
export const Default: Story = {
  render: () => (
    <Modes>
      <Example />
    </Modes>
  ),
};
