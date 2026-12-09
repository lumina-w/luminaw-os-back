import type { Meta, StoryObj } from '@storybook/react-vite';
import { Badge } from '@/components/atoms/badge/badge';
import { Byline } from '@/components/molecules/byline/byline';
import { Money } from '@/components/molecules/money/money';
import { ApprovalItem } from '@/components/molecules/approval-item/approval-item';
import { Modes } from '@/components/story-kit';

const meta = {
  title: 'Molecules/ApprovalItem',
  component: ApprovalItem,
  args: {
    title: 'Gasto: licencia de diseño',
    pending: true,
    approveLabel: 'Aprobar',
    rejectLabel: 'Rechazar',
  },
} satisfies Meta<typeof ApprovalItem>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: (args) => (
    <Modes>
      <ApprovalItem
        {...args}
        requester={<Byline name="Ana Restrepo" meta="Hace 2 horas" />}
        summary="Renovación anual para el equipo de diseño."
        meta={<Money amount={480000} currency="COP" locale="es-CO" />}
      />
      <ApprovalItem
        {...args}
        title="Propuesta para Creador A"
        pending={false}
        status={<Badge variant="subtle">Aprobada</Badge>}
      />
    </Modes>
  ),
};
