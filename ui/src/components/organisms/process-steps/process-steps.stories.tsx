import type { Meta, StoryObj } from '@storybook/react-vite';
import { Modes } from '@/components/story-kit';
import { ProcessSteps } from '@/components/organisms/process-steps/process-steps';

const meta = { title: 'Organisms/ProcessSteps', component: ProcessSteps } satisfies Meta<
  typeof ProcessSteps
>;
export default meta;
type Story = StoryObj;

/** How the work goes, as numbered steps with their duration. */
export const Default: Story = {
  render: () => (
    <Modes stacked>
      <ProcessSteps
        index={3}
        eyebrow="Proceso"
        title="Cómo trabajamos"
        steps={[
          {
            id: '1',
            title: 'Diagnóstico',
            duration: 'Semana 1',
            description: 'Entendemos el problema y el negocio.',
          },
          {
            id: '2',
            title: 'Diseño',
            duration: 'Semana 2',
            description: 'Modelo de datos y flujos.',
          },
          {
            id: '3',
            title: 'Construcción',
            duration: 'Semanas 3 a 6',
            description: 'Entregas cada semana.',
          },
          {
            id: '4',
            title: 'Lanzamiento',
            duration: 'Semana 7',
            description: 'Producción y acompañamiento.',
          },
        ]}
      />
    </Modes>
  ),
};
