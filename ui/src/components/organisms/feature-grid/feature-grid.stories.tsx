import type { Meta, StoryObj } from '@storybook/react-vite';
import { Text } from '@/components/atoms/text/text';
import { Modes } from '@/components/story-kit';
import { FeatureGrid } from '@/components/organisms/feature-grid/feature-grid';

const meta = { title: 'Organisms/FeatureGrid', component: FeatureGrid } satisfies Meta<
  typeof FeatureGrid
>;
export default meta;
type Story = StoryObj;

/** Services, benefits, pains and why us share one grid, with or without cards. */
export const Default: Story = {
  render: () => (
    <Modes stacked>
      <FeatureGrid
        index={1}
        eyebrow="Servicios"
        title="Lo que hago"
        variant="cards"
        items={[
          {
            id: 'api',
            icon: 'cpu',
            title: 'Backend a medida',
            href: '#api',
            description: 'APIs en Django o Node con pruebas y despliegue continuo.',
            points: ['Arquitectura y modelo de datos', 'Pruebas automáticas', 'CI/CD'],
            meta: (
              <Text variant="caption" tone="secondary">
                Desde 4 semanas
              </Text>
            ),
          },
          {
            id: 'sec',
            icon: 'shield-check',
            title: 'Auditoría AppSec',
            href: '#sec',
            description: 'Revisión de código y pruebas de la aplicación con un informe accionable.',
            points: ['OWASP ASVS', 'Informe con prioridades'],
          },
          {
            id: 'mvp',
            icon: 'rocket',
            title: 'MVP en producción',
            href: '#mvp',
            description: 'De la idea a un producto que cobra, en semanas.',
          },
        ]}
      />
      <FeatureGrid
        tone="danger"
        title="El problema"
        columns={2}
        items={[
          {
            id: '1',
            icon: 'warning',
            title: 'Datos en hojas sueltas',
            description: 'Nadie sabe cuál es la versión buena.',
          },
          {
            id: '2',
            icon: 'clock',
            title: 'Seguimientos olvidados',
            description: 'Los clientes se enfrían esperando respuesta.',
          },
        ]}
      />
    </Modes>
  ),
};
