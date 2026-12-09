import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { Button } from '@/components/atoms/button/button';
import {
  SchemaForm,
  type SchemaField,
  type SchemaValues,
} from '@/components/organisms/schema-form/schema-form';
import { Modes } from '@/components/story-kit';

const meta = {
  title: 'Organisms/SchemaForm',
  component: SchemaForm,
  args: { fields: [], values: {}, onChange: () => {}, onSubmit: () => {}, submitLabel: 'Guardar' },
} satisfies Meta<typeof SchemaForm>;
export default meta;
type Story = StoryObj<typeof meta>;

const fields: SchemaField[] = [
  { name: 'name', label: 'Nombre', kind: 'text', required: true },
  { name: 'email', label: 'Correo', kind: 'email', placeholder: 'nombre@correo.com' },
  {
    name: 'stage',
    label: 'Etapa',
    kind: 'select',
    emptyText: 'Sin etapas',
    placeholder: 'Elegir etapa',
    options: [
      { value: 'new', label: 'Nuevo' },
      { value: 'talking', label: 'En conversación' },
    ],
  },
  {
    name: 'next',
    label: 'Próximo contacto',
    kind: 'date',
    locale: 'es-CO',
    labels: { open: 'Elegir fecha', previousMonth: 'Mes anterior', nextMonth: 'Mes siguiente' },
  },
  { name: 'value', label: 'Valor estimado', kind: 'money', currency: 'COP', locale: 'es-CO' },
  {
    name: 'niches',
    label: 'Subnichos',
    kind: 'tags',
    max: 3,
    limitText: 'Máximo tres.',
    removeLabel: (tag) => `Quitar ${tag}`,
  },
  { name: 'notes', label: 'Notas', kind: 'textarea', wide: true },
  {
    name: 'consent',
    label: 'Consentimiento',
    kind: 'checkbox',
    text: 'Aceptó ser contactado',
    wide: true,
  },
];

function Example() {
  const [values, setValues] = useState<SchemaValues>({ niches: ['Ahorro'] });
  const [errors, setErrors] = useState<Record<string, string>>({});
  return (
    <SchemaForm
      title="Nuevo prospecto"
      fields={fields}
      values={values}
      onChange={setValues}
      errors={errors}
      columns={2}
      optionalText="Opcional"
      submitLabel="Guardar prospecto"
      cancel={<Button variant="tertiary">Cancelar</Button>}
      onSubmit={(next) => setErrors(next.name ? {} : { name: 'Escribe el nombre.' })}
    />
  );
}

/** Every field kind, two columns from 640px. */
export const Default: Story = {
  render: () => (
    <Modes>
      <Example />
    </Modes>
  ),
};
