import type { Meta, StoryObj } from '@storybook/react-vite';
import { Text } from '@/components/atoms/text/text';
import { ResponsiveTabs } from '@/components/molecules/responsive-tabs/responsive-tabs';
import { Modes } from '@/components/story-kit';

const items = [
  {
    value: 'summary',
    label: 'Resumen',
    icon: 'squares-four' as const,
    content: <Text>Resumen del mes.</Text>,
  },
  {
    value: 'prospects',
    label: 'Prospectos',
    icon: 'users' as const,
    content: <Text>38 prospectos.</Text>,
  },
  {
    value: 'money',
    label: 'Dinero',
    icon: 'coin' as const,
    content: <Text>Ingresos y gastos.</Text>,
  },
  {
    value: 'reports',
    label: 'Reportes',
    icon: 'chart-bar' as const,
    content: null,
    disabled: true,
    disabledReason: 'Disponible cuando cierre el mes',
  },
];

const meta = {
  title: 'Molecules/ResponsiveTabs',
  component: ResponsiveTabs,
  args: { items, label: 'Secciones', pickerLabel: 'Sección' },
} satisfies Meta<typeof ResponsiveTabs>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Tabs from 768px; a select below. Resize the viewport to see the switch. */
export const Default: Story = {
  render: (args) => (
    <Modes>
      <ResponsiveTabs {...args} />
    </Modes>
  ),
};
