import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { Button } from '@/components/atoms/button/button';
import { Select } from '@/components/atoms/select/select';
import { SearchField } from '@/components/molecules/search-field/search-field';
import { SegmentedFilter } from '@/components/molecules/segmented-filter/segmented-filter';
import { FilterToolbar } from '@/components/organisms/filter-toolbar/filter-toolbar';
import { Modes } from '@/components/story-kit';

const meta = {
  title: 'Organisms/FilterToolbar',
  component: FilterToolbar,
  args: { label: 'Filtrar prospectos' },
} satisfies Meta<typeof FilterToolbar>;
export default meta;
type Story = StoryObj<typeof meta>;

function Example() {
  const [stage, setStage] = useState<string>();
  return (
    <FilterToolbar
      label="Filtrar prospectos"
      search={<SearchField aria-label="Buscar prospectos" placeholder="Nombre o nicho" />}
      filters={
        <Select
          aria-label="Etapa"
          placeholder="Todas las etapas"
          emptyText="Sin etapas"
          value={stage}
          onValueChange={setStage}
          options={[
            { value: 'new', label: 'Nuevo' },
            { value: 'talking', label: 'En conversación' },
            { value: 'won', label: 'Cerrado' },
          ]}
        />
      }
      view={
        <SegmentedFilter
          label="Vista"
          defaultValue="list"
          options={[
            { value: 'list', label: 'Lista', icon: 'list', iconOnly: true },
            { value: 'board', label: 'Tablero', icon: 'kanban', iconOnly: true },
          ]}
        />
      }
      actions={<Button icon="plus">Crear prospecto</Button>}
      summary="38 prospectos"
      onClear={() => setStage(undefined)}
      clearLabel="Quitar filtros"
    />
  );
}

/** Search, a picker, the view switch, an action and the count; each part is optional. */
export const Default: Story = {
  render: () => (
    <Modes>
      <Example />
      <FilterToolbar
        label="Buscar artículos"
        search={<SearchField aria-label="Buscar artículos" placeholder="Título o etiqueta" />}
      />
    </Modes>
  ),
};
