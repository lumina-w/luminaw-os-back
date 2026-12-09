import type { Meta, StoryObj } from '@storybook/react-vite';
import { Avatar } from '@/components/atoms/avatar/avatar';
import { Badge } from '@/components/atoms/badge/badge';
import { Button } from '@/components/atoms/button/button';
import { Text } from '@/components/atoms/text/text';
import { RecordList } from '@/components/organisms/record-list/record-list';
import { Modes } from '@/components/story-kit';

const items = [
  {
    id: '1',
    title: 'Propuesta para Creador A',
    href: '#1',
    media: <Avatar name="Creador A" />,
    badges: <Badge variant="subtle">Esperando aprobación</Badge>,
    description: 'Lanzamiento de curso, tres meses.',
    meta: (
      <Text variant="caption" tone="secondary">
        Actualizada hace 2 horas
      </Text>
    ),
    actions: (
      <Button variant="secondary" size="compact" icon="check">
        Aprobar
      </Button>
    ),
  },
  {
    id: '2',
    title: 'Propuesta para Creador B',
    media: <Avatar name="Creador B" />,
    description: 'Webinar y secuencia de correos.',
  },
];

const meta = {
  title: 'Organisms/RecordList',
  component: RecordList,
  args: { label: 'Propuestas', items },
} satisfies Meta<typeof RecordList>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Rows: Story = {
  render: (args) => (
    <Modes>
      <RecordList {...args} />
    </Modes>
  ),
};

export const Cards: Story = {
  render: (args) => (
    <Modes>
      <RecordList {...args} variant="cards" />
    </Modes>
  ),
};
