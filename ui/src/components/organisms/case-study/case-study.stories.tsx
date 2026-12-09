import type { Meta, StoryObj } from '@storybook/react-vite';
import { Text } from '@/components/atoms/text/text';
import { Figure } from '@/components/molecules/figure/figure';
import { Modes } from '@/components/story-kit';
import logo from '@/assets/brands/wavival/logo.webp';
import { CaseStudy } from '@/components/organisms/case-study/case-study';

const meta = { title: 'Organisms/CaseStudy', component: CaseStudy } satisfies Meta<
  typeof CaseStudy
>;
export default meta;
type Story = StoryObj;

/** A project in numbered sections, with brief, results and an index on wide screens. */
export const Default: Story = {
  render: () => (
    <Modes stacked>
      <CaseStudy
        eyebrow="TerraCore"
        title="Un ERP agrícola que funciona sin conexión"
        summary="Cómo llevamos el registro de campo a fincas sin señal."
        cover={<Figure src={logo} alt="TerraCore" ratio="16/9" />}
        brief={[
          { id: 'role', label: 'Rol', content: 'Backend y AppSec' },
          { id: 'time', label: 'Duración', content: '6 meses' },
          { id: 'stack', label: 'Stack', content: 'Django, PostgreSQL, React' },
        ]}
        resultsTitle="Resultados"
        results={[
          { id: '1', value: '98%', label: 'Registros sincronizados al primer intento' },
          { id: '2', value: '3x', label: 'Más rápido que la hoja de cálculo' },
        ]}
        indexLabel="En este caso"
        sections={[
          {
            id: 'challenge',
            label: 'Reto',
            title: 'Sin señal en el campo',
            content: <Text>Las fincas pasan días sin conexión.</Text>,
          },
          {
            id: 'approach',
            label: 'Enfoque',
            title: 'Cola local y versiones',
            content: <Text>Cada escritura se guarda en el dispositivo.</Text>,
          },
          {
            id: 'tech',
            label: 'Detalle técnico',
            title: 'Conflictos y reintentos',
            content: <Text>Cada registro lleva su versión.</Text>,
          },
        ]}
      />
    </Modes>
  ),
};
