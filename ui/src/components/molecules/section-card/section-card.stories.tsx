import type { Meta, StoryObj } from '@storybook/react-vite';
import { Badge } from '@/components/atoms/badge/badge';
import { Button } from '@/components/atoms/button/button';
import { Row } from '@/components/molecules/row/row';
import { SectionCard } from '@/components/molecules/section-card/section-card';
import { Modes } from '@/components/story-kit';

const meta = {
  title: 'Molecules/SectionCard',
  component: SectionCard,
  args: { title: 'Próximos seguimientos', children: null },
} satisfies Meta<typeof SectionCard>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: () => (
    <Modes>
      <SectionCard
        title="Próximos seguimientos"
        badge={<Badge>3</Badge>}
        description="Los que vencen esta semana."
        actions={
          <Button variant="ghost" size="compact" icon="plus">
            Agregar
          </Button>
        }
      >
        <Row label="Lunes">Llamada de cierre</Row>
        <Row label="Miércoles">Enviar propuesta</Row>
      </SectionCard>
      <SectionCard title="Solo título y contenido">
        <Row label="Estado">Sin pendientes</Row>
      </SectionCard>
    </Modes>
  ),
};
