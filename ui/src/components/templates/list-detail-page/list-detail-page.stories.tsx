import type { Meta, StoryObj } from '@storybook/react-vite';
import { Button } from '@/components/atoms/button/button';
import { Row } from '@/components/molecules/row/row';
import { SearchField } from '@/components/molecules/search-field/search-field';
import { SectionCard } from '@/components/molecules/section-card/section-card';
import { PageHeader } from '@/components/organisms/page-header/page-header';
import { Modes } from '@/components/story-kit';
import { ListDetailPage } from '@/components/templates/list-detail-page/list-detail-page';

const meta = {
  title: 'Templates/ListDetailPage',
  component: ListDetailPage,
  parameters: { layout: 'fullscreen' },
  args: { children: null },
} satisfies Meta<typeof ListDetailPage>;
export default meta;
type Story = StoryObj<typeof meta>;

const list = (
  <SectionCard title="Prospectos">
    <Row label="Creador A">En conversación</Row>
    <Row label="Creador B">Seguimiento 3 de 10</Row>
    <Row label="Creador C">Nuevo</Row>
  </SectionCard>
);

/** Records with a search and the selected one beside them from the large breakpoint. */
export const Default: Story = {
  render: () => (
    <Modes stacked>
      <ListDetailPage
        header={
          <PageHeader title="Prospectos" actions={<Button icon="plus">Crear prospecto</Button>} />
        }
        toolbar={<SearchField aria-label="Buscar prospectos" placeholder="Nombre o nicho" />}
        detail={
          <SectionCard title="Creador A">
            <Row label="Nicho">Finanzas personales</Row>
            <Row label="Último contacto">Hace 2 días</Row>
          </SectionCard>
        }
        detailLabel="Prospecto seleccionado"
      >
        {list}
      </ListDetailPage>
    </Modes>
  ),
};

/** Only the list: no header, toolbar or detail. */
export const ListOnly: Story = {
  render: () => (
    <Modes stacked>
      <ListDetailPage>{list}</ListDetailPage>
    </Modes>
  ),
};
