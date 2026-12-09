import type { Meta, StoryObj } from '@storybook/react-vite';
import { Modes } from '@/components/story-kit';
import { TableOfContents } from '@/components/organisms/table-of-contents/table-of-contents';

const meta = { title: 'Organisms/TableOfContents', component: TableOfContents } satisfies Meta<
  typeof TableOfContents
>;
export default meta;
type Story = StoryObj;

/** Contents that follow the scroll; the current section is marked. */
export const Default: Story = {
  render: () => (
    <Modes stacked>
      <TableOfContents
        label="Contenido"
        activeId="window"
        items={[
          { id: 'problem', label: 'El problema' },
          { id: 'window', label: 'Ventana deslizante' },
          { id: 'redis', label: 'Con Redis', level: 3 },
          { id: 'answers', label: 'Respuestas que explican' },
        ]}
      />
    </Modes>
  ),
};
