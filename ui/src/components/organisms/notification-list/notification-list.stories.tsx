import type { Meta, StoryObj } from '@storybook/react-vite';
import { NotificationList } from '@/components/organisms/notification-list/notification-list';
import { Modes } from '@/components/story-kit';

const meta = {
  title: 'Organisms/NotificationList',
  component: NotificationList,
  args: {
    label: 'Notificaciones',
    unreadLabel: 'Sin leer',
    urgentLabel: 'Urgente',
    items: [
      {
        id: '1',
        title: 'Aprobación pendiente',
        body: 'Gasto de licencia de diseño.',
        time: 'Hace 5 min',
        unread: true,
        urgent: true,
        icon: 'warning',
        href: '#1',
      },
      {
        id: '2',
        title: 'Nueva tarea asignada',
        body: 'Enviar propuesta a Creador A.',
        time: 'Hace 1 h',
        unread: true,
        icon: 'list-checks',
      },
      { id: '3', title: 'Reporte enviado', time: 'Ayer', icon: 'check' },
    ],
  },
} satisfies Meta<typeof NotificationList>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: (args) => (
    <Modes>
      <NotificationList {...args} />
    </Modes>
  ),
};
