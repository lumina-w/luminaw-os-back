import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { Row } from '@/components/molecules/row/row';
import { FilterBar } from '@/components/molecules/chip-list/chip-list';
import { Pagination } from '@/components/molecules/pagination/pagination';
import { SectionCard } from '@/components/molecules/section-card/section-card';
import { PageHeader } from '@/components/organisms/page-header/page-header';
import { Modes } from '@/components/story-kit';
import { ListingPage } from '@/components/templates/listing-page/listing-page';

const meta = {
  title: 'Templates/ListingPage',
  component: ListingPage,
  parameters: { layout: 'fullscreen' },
  args: { children: null },
} satisfies Meta<typeof ListingPage>;
export default meta;
type Story = StoryObj<typeof meta>;

function Listing() {
  const [selected, setSelected] = useState<string[]>([]);
  const [page, setPage] = useState(1);
  return (
    <ListingPage
      header={<PageHeader size="hero" title="Blog" description="Notas de backend y AppSec." />}
      featured={<SectionCard title="Destacado">Cómo revisar los permisos de una API</SectionCard>}
      toolbar={
        <FilterBar
          label="Categorías"
          items={[
            { value: 'security', label: 'Seguridad' },
            { value: 'backend', label: 'Backend' },
          ]}
          selected={selected}
          onChange={setSelected}
        />
      }
      stickyToolbar
      pagination={
        <Pagination
          page={page}
          pages={3}
          onPageChange={setPage}
          label="Páginas"
          previousLabel="Anterior"
          nextLabel="Siguiente"
          previousDisabledReason="Ya estás en la primera página"
          nextDisabledReason="Ya estás en la última página"
          pageLabel={(number) => `Página ${number}`}
        />
      }
    >
      <SectionCard title="Artículos">
        <Row label="Seguridad">Cómo revisar los permisos de una API</Row>
        <Row label="Backend">Colas de trabajo sin perder mensajes</Row>
      </SectionCard>
    </ListingPage>
  );
}

/** Header, featured item, sticky filters, items and pagination; only the items are required. */
export const Default: Story = {
  render: () => (
    <Modes stacked>
      <Listing />
    </Modes>
  ),
};
