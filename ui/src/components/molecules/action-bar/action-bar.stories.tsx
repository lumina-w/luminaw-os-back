import type { Meta, StoryObj } from '@storybook/react-vite';
import { ActionBar } from '@/components/molecules/action-bar/action-bar';
import { Modes } from '@/components/story-kit';

const meta = {
  title: 'Molecules/ActionBar',
  component: ActionBar,
  args: {
    label: 'Acciones de la propuesta',
    moreLabel: 'Más acciones',
    actions: [
      { id: 'approve', label: 'Aprobar', icon: 'check' },
      { id: 'agent', label: 'Enviar al agente', icon: 'sparkle' },
      { id: 'edit', label: 'Editar', icon: 'pencil-simple' },
      { id: 'export', label: 'Exportar', icon: 'export' },
      {
        id: 'delete',
        label: 'Eliminar',
        icon: 'trash',
        tone: 'danger',
        disabled: true,
        disabledReason: 'Ya fue enviada',
      },
    ],
  },
} satisfies Meta<typeof ActionBar>;
export default meta;
type Story = StoryObj<typeof meta>;

/** The first three as buttons, the rest in a menu. */
export const Default: Story = {
  render: (args) => (
    <Modes>
      <ActionBar {...args} />
    </Modes>
  ),
};
