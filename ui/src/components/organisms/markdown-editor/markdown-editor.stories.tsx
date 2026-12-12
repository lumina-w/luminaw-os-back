import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { Text } from '@/components/atoms/text/text';
import { Modes } from '@/components/story-kit';
import { MarkdownEditor } from '@/components/organisms/markdown-editor/markdown-editor';
import { Prose } from '@/components/organisms/prose/prose';

const meta = { title: 'Organisms/MarkdownEditor', component: MarkdownEditor } satisfies Meta<
  typeof MarkdownEditor
>;
export default meta;
type Story = StoryObj;

function EditorDemo() {
  const [value, setValue] = useState('## Ventana deslizante\n\nCada llave tiene una **cuota**.');
  return (
    <MarkdownEditor
      value={value}
      onValueChange={setValue}
      placeholder="Escribe en markdown"
      previewEmpty={<Text tone="secondary">Nada que mostrar todavía.</Text>}
      renderPreview={(text) => (
        <Prose size="compact">
          {text.split('\n\n').map((block) => (
            <p key={block}>{block}</p>
          ))}
        </Prose>
      )}
      labels={{
        field: 'Cuerpo del artículo',
        toolbar: 'Formato',
        tabs: 'Editor',
        write: 'Escribir',
        preview: 'Vista previa',
        actions: {
          heading: 'Título',
          subheading: 'Subtítulo',
          bold: 'Negrita',
          italic: 'Cursiva',
          link: 'Enlace',
          bullets: 'Lista',
          numbers: 'Lista numerada',
          quote: 'Cita',
          code: 'Código',
        },
      }}
    />
  );
}

/** A markdown field with a formatting toolbar and a preview tab. */
export const Default: Story = {
  render: () => (
    <Modes stacked>
      <EditorDemo />
    </Modes>
  ),
};
