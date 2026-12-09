import type { Meta, StoryObj } from '@storybook/react-vite';
import { Modes } from '@/components/story-kit';
import { StatGrid } from '@/components/organisms/stat-grid/stat-grid';

const items = [
  {
    value: '$12,4 M',
    label: 'Ingresos del mes',
    trend: { direction: 'up' as const, children: '8% más que noviembre' },
  },
  { value: '38', label: 'Prospectos activos' },
  { value: '6', label: 'Lanzamientos en curso' },
  {
    value: '92%',
    label: 'Respuestas a tiempo',
    trend: { direction: 'down' as const, children: '3% menos' },
  },
];

const meta = {
  title: 'Organisms/StatGrid',
  component: StatGrid,
  args: { items },
} satisfies Meta<typeof StatGrid>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Any number of figures: one column on phones, two from small, up to four on wide screens. */
export const Default: Story = {
  render: (args) => (
    <Modes stacked>
      <StatGrid {...args} label="Este mes" />
      <StatGrid items={items.slice(0, 2)} framed={false} />
    </Modes>
  ),
};
