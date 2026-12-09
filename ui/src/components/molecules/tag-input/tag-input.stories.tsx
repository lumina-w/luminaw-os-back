import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { Field } from '@/components/molecules/field/field';
import { TagInput } from '@/components/molecules/tag-input/tag-input';
import { Modes } from '@/components/story-kit';

const meta = {
  title: 'Molecules/TagInput',
  component: TagInput,
  args: { value: [], onValueChange: () => {}, removeLabel: (tag: string) => `Quitar ${tag}` },
} satisfies Meta<typeof TagInput>;
export default meta;
type Story = StoryObj<typeof meta>;

function Example() {
  const [tags, setTags] = useState<string[]>(['Ahorro', 'Inversión']);
  return (
    <Field label="Subnichos" helper="Escribe y presiona Enter.">
      {(control) => (
        <TagInput
          id={control.id}
          aria-describedby={control['aria-describedby']}
          value={tags}
          onValueChange={setTags}
          max={3}
          limitText="Máximo tres subnichos."
          removeLabel={(tag) => `Quitar ${tag}`}
          suggestions={['Deudas', 'Cripto', 'Presupuesto']}
          placeholder="Agregar subnicho"
        />
      )}
    </Field>
  );
}

/** Three tags at most: the field locks and says why. */
export const Default: Story = {
  render: () => (
    <Modes>
      <Example />
    </Modes>
  ),
};
