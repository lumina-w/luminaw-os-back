import type { Meta, StoryObj } from '@storybook/react-vite';
import { Badge } from '@/components/atoms/badge/badge';
import { Row } from '@/components/molecules/row/row';
import { SectionCard } from '@/components/molecules/section-card/section-card';
import { PageHeader } from '@/components/organisms/page-header/page-header';
import { StatGrid } from '@/components/organisms/stat-grid/stat-grid';
import { Modes } from '@/components/story-kit';
import { DashboardPage } from '@/components/templates/dashboard-page/dashboard-page';

const meta = {
  title: 'Templates/DashboardPage',
  component: DashboardPage,
  parameters: { layout: 'fullscreen' },
} satisfies Meta<typeof DashboardPage>;
export default meta;
type Story = StoryObj<typeof meta>;

/** KPIs and panels; the product chooses which panels and in what order. */
export const Default: Story = {
  render: () => (
    <Modes stacked>
      <DashboardPage
        header={<PageHeader title="Inicio" description="Lo que pasa hoy." />}
        stats={
          <StatGrid
            label="Este mes"
            items={[
              { value: '$12,4 M', label: 'Ingresos' },
              { value: '38', label: 'Prospectos' },
              { value: '6', label: 'Lanzamientos' },
              { value: '92%', label: 'Respuestas a tiempo' },
            ]}
          />
        }
      >
        <SectionCard title="Seguimientos de hoy" badge={<Badge>2</Badge>}>
          <Row label="10:00">Llamada con un prospecto</Row>
          <Row label="15:00">Enviar propuesta</Row>
        </SectionCard>
        <SectionCard title="Lanzamientos">
          <Row label="Calentamiento">2</Row>
          <Row label="Webinar">1</Row>
        </SectionCard>
      </DashboardPage>
    </Modes>
  ),
};

/** Only the panels, stacked in one column. */
export const PanelsOnly: Story = {
  render: () => (
    <Modes stacked>
      <DashboardPage columns={1}>
        <SectionCard title="Un solo panel">
          <Row label="Estado">Al día</Row>
        </SectionCard>
      </DashboardPage>
    </Modes>
  ),
};
