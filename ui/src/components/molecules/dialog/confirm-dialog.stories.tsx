import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { Modes } from '@/components/story-kit';
import { Button } from '@/components/atoms/button/button';
import { ConfirmDialog } from '@/components/molecules/dialog/dialog';

const meta = { title: 'Molecules/ConfirmDialog', component: ConfirmDialog } satisfies Meta;
export default meta;
type Story = StoryObj;
function Example() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button className="w-dialog-trigger" icon="plus" onClick={() => setOpen(true)}>
        Open confirmation
      </Button>
      <ConfirmDialog
        open={open}
        title="Remove item?"
        onClose={() => setOpen(false)}
        onConfirm={() => setOpen(false)}
        confirmLabel="Remove"
        cancelLabel="Cancel"
      >
        This action removes the item.
      </ConfirmDialog>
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
