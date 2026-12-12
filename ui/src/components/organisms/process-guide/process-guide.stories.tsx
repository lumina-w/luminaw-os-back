import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { Text } from '@/components/atoms/text/text';
import { Modes } from '@/components/story-kit';
import {
  ProcessGuide,
  type ProcessGuideStep,
} from '@/components/organisms/process-guide/process-guide';

const meta = { title: 'Organisms/ProcessGuide', component: ProcessGuide } satisfies Meta<
  typeof ProcessGuide
>;
export default meta;
type Story = StoryObj;

function GuideDemo() {
  const [steps, setSteps] = useState<ProcessGuideStep[]>([
    {
      id: '1',
      name: 'Enviar la propuesta',
      title: 'Enviar la propuesta',
      done: true,
      meta: 'Comercial',
    },
    {
      id: '2',
      name: 'Firmar el contrato',
      title: 'Firmar el contrato',
      meta: '1 día',
      content: <Text>Usa la plantilla de contrato y envíala por correo.</Text>,
    },
    {
      id: '3',
      name: 'Crear el proyecto',
      title: 'Crear el proyecto',
      content: <Text>Abre el proyecto en el OS con su backlog inicial.</Text>,
    },
  ]);
  return (
    <ProcessGuide
      title="Incorporar un cliente"
      description="Desde la propuesta aceptada hasta el primer sprint."
      steps={steps}
      progressLabel={(done, total) => `${done} de ${total} hechos`}
      onToggle={(id, done) =>
        setSteps((list) => list.map((step) => (step.id === id ? { ...step, done } : step)))
      }
    />
  );
}

/** A process as a checklist with instructions per step and the progress on top. */
export const Default: Story = {
  render: () => (
    <Modes stacked>
      <GuideDemo />
    </Modes>
  ),
};
