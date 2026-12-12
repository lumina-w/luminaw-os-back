import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { Badge } from '@/components/atoms/badge/badge';
import { DropdownMenu } from '@/components/molecules/dropdown-menu/dropdown-menu';
import { EmptyState } from '@/components/molecules/empty-state/empty-state';
import { Money } from '@/components/molecules/money/money';
import { Pagination } from '@/components/molecules/pagination/pagination';
import {
  DataTable,
  type DataTableColumn,
  type DataTableSort,
} from '@/components/organisms/data-table/data-table';
import { Modes } from '@/components/story-kit';

interface Prospect {
  id: string;
  name: string;
  niche: string;
  stage: string;
  value: number;
}

const rows: Prospect[] = [
  {
    id: 'a',
    name: 'Creador A',
    niche: 'Finanzas personales',
    stage: 'En conversación',
    value: 1200000,
  },
  { id: 'b', name: 'Creador B', niche: 'Fitness', stage: 'Nuevo', value: 800000 },
  { id: 'c', name: 'Creador C', niche: 'Cocina', stage: 'Cerrado', value: 2500000 },
];

const columns: DataTableColumn<Prospect>[] = [
  { id: 'name', header: 'Nombre', cell: (row) => row.name, sortable: true, primary: true },
  { id: 'niche', header: 'Nicho', cell: (row) => row.niche },
  { id: 'stage', header: 'Etapa', cell: (row) => <Badge variant="subtle">{row.stage}</Badge> },
  {
    id: 'value',
    header: 'Valor',
    align: 'end',
    sortable: true,
    cell: (row) => <Money amount={row.value} currency="COP" locale="es-CO" />,
  },
];

function Example() {
  const [sort, setSort] = useState<DataTableSort>({ column: 'name', direction: 'ascending' });
  const [selected, setSelected] = useState<string[]>([]);
  const [page, setPage] = useState(1);
  const sorted = [...rows].sort((a, b) => {
    const key = sort.column as keyof Prospect;
    const order = a[key] < b[key] ? -1 : a[key] > b[key] ? 1 : 0;
    return sort.direction === 'ascending' ? order : -order;
  });
  return (
    <DataTable
      label="Prospectos"
      columns={columns}
      rows={sorted}
      rowKey={(row) => row.id}
      sort={sort}
      onSortChange={setSort}
      selection={{
        selected,
        onChange: setSelected,
        allLabel: 'Seleccionar todos',
        rowLabel: (key) => `Seleccionar ${rows.find((row) => row.id === key)?.name ?? key}`,
      }}
      actionsLabel="Acciones"
      rowActions={(row) => (
        <DropdownMenu
          label={`Acciones de ${row.name}`}
          icon="dots-three"
          iconOnly
          align="end"
          items={[
            { label: 'Editar', icon: 'pencil-simple' },
            { label: 'Eliminar', icon: 'trash', danger: true },
          ]}
        />
      )}
      footer={
        <Pagination
          page={page}
          pages={4}
          onPageChange={setPage}
          label="Páginas"
          previousLabel="Anterior"
          nextLabel="Siguiente"
          previousDisabledReason="Ya estás en la primera página"
          nextDisabledReason="Ya estás en la última página"
          pageLabel={(number) => `Página ${number}`}
        />
      }
    />
  );
}

const meta = {
  title: 'Organisms/DataTable',
  component: DataTable,
  args: { label: 'Prospectos', columns: [], rows: [], rowKey: () => '' },
} satisfies Meta<typeof DataTable>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Sort, selection, row menu and pagination; rows stack below 640px. */
export const Default: Story = {
  render: () => (
    <Modes>
      <Example />
    </Modes>
  ),
};

/** No rows: the empty state takes the place of the body. */
export const Empty: Story = {
  render: () => (
    <Modes>
      <DataTable
        label="Prospectos"
        showCaption
        columns={columns}
        rows={[]}
        rowKey={(row) => row.id}
        empty={<EmptyState title="Aún no hay prospectos" description="Crea el primero." />}
      />
    </Modes>
  ),
};
