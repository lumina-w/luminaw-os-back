import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { Badge } from '@/components/atoms/badge/badge';
import { Button } from '@/components/atoms/button/button';
import { ActionBar } from '@/components/molecules/action-bar/action-bar';
import { DetailDialog } from '@/components/organisms/detail-dialog/detail-dialog';

const meta = {
  title: 'Organisms/DetailDialog',
  component: DetailDialog,
  args: { open: false, onClose: () => {}, title: 'Tarea' },
} satisfies Meta<typeof DetailDialog>;
export default meta;
type Story = StoryObj<typeof meta>;

function Example() {
  const [open, setOpen] = useState(true);
  return (
    <>
      <Button icon="eye" onClick={() => setOpen(true)}>
        Ver tarea
      </Button>
      <DetailDialog
        open={open}
        onClose={() => setOpen(false)}
        title="Enviar propuesta a Creador A"
        status={<Badge variant="subtle">En curso</Badge>}
        fields={[
          { label: 'Responsable', value: 'Ana' },
          { label: 'Vence', value: '12 de diciembre' },
          { label: 'Prioridad', value: 'Alta' },
        ]}
        actions={
          <ActionBar
            label="Acciones de la tarea"
            moreLabel="Más acciones"
            actions={[
              { id: 'done', label: 'Completar', icon: 'check' },
              { id: 'block', label: 'Bloquear', icon: 'lock' },
              { id: 'cancel', label: 'Cancelar', icon: 'x', tone: 'danger' },
            ]}
          />
        }
      />
    </>
  );
}

export const Default: Story = { render: () => <Example /> };
