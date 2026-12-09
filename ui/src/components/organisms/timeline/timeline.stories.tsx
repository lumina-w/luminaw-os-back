import type { Meta, StoryObj } from '@storybook/react-vite';
import { Modes } from '@/components/story-kit';
import { Timeline } from '@/components/organisms/timeline/timeline';

const meta = {
  title: 'Organisms/Timeline',
  component: Timeline,
  args: {
    label: 'Historial del incidente',
    items: [
      {
        id: '1',
        title: 'Alerta abierta',
        time: '10:02',
        icon: 'warning',
        tone: 'danger',
        description: 'La API no responde.',
      },
      {
        id: '2',
        title: 'Responsable asignado',
        time: '10:05',
        icon: 'user',
        tone: 'info',
        actor: 'Ana',
      },
      { id: '3', title: 'Servicio restablecido', time: '10:40', icon: 'check', tone: 'success' },
      { id: '4', title: 'Postmortem pendiente', time: 'Mañana', tone: 'warning' },
    ],
  },
} satisfies Meta<typeof Timeline>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: (args) => (
    <Modes>
      <Timeline {...args} />
    </Modes>
  ),
};
