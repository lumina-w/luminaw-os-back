import type { Meta, StoryObj } from '@storybook/react-vite';
import { Badge } from '@/components/atoms/badge/badge';
import { Button } from '@/components/atoms/button/button';
import { Modes } from '@/components/story-kit';
import { Agenda } from '@/components/organisms/agenda/agenda';

const meta = { title: 'Organisms/Agenda', component: Agenda } satisfies Meta<typeof Agenda>;
export default meta;
type Story = StoryObj;

/** What is due, grouped by day: follow-ups, calls, deliveries. */
export const Default: Story = {
  render: () => (
    <Modes stacked>
      <Agenda
        label="Seguimientos de la semana"
        days={[
          {
            id: 'today',
            label: 'Hoy',
            items: [
              {
                id: '1',
                time: '09:00',
                title: 'Escribir a Carolina',
                meta: 'WhatsApp · Propuesta enviada',
                tone: 'danger',
                status: <Badge variant="subtle">Vencido</Badge>,
                actions: (
                  <Button variant="tertiary" size="compact">
                    Marcar hecho
                  </Button>
                ),
              },
              { id: '2', time: '15:30', title: 'Llamada con Andrés', meta: 'Demo', tone: 'info' },
            ],
          },
          { id: 'tomorrow', label: 'Mañana', items: [], empty: 'Sin seguimientos.' },
        ]}
      />
    </Modes>
  ),
};
