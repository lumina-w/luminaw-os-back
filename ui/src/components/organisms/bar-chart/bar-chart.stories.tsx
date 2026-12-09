import type { Meta, StoryObj } from '@storybook/react-vite';
import { BarChart } from '@/components/organisms/bar-chart/bar-chart';
import { Modes } from '@/components/story-kit';

const months = ['Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
const millions = (value: number) => `$${(value / 1_000_000).toFixed(1)}M`;

const meta = {
  title: 'Organisms/BarChart',
  component: BarChart,
  args: {
    label: 'Ingresos',
    categoryLabel: 'Mes',
    categories: months,
    series: [
      { id: 'income', label: 'Ingresos', values: [2.1e6, 2.4e6, 2.2e6, 3.1e6, 3.6e6, 4.2e6] },
    ],
  },
} satisfies Meta<typeof BarChart>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Positive and negative bars, and stacked series. */
export const Default: Story = {
  render: (args) => (
    <Modes>
      <BarChart
        {...args}
        label="Flujo de caja"
        formatValue={millions}
        series={[
          {
            id: 'in',
            label: 'Entradas',
            values: [2.1e6, 2.4e6, 2.2e6, 3.1e6, 3.6e6, 4.2e6],
            tone: 2,
          },
          {
            id: 'out',
            label: 'Salidas',
            values: [-1.2e6, -1.4e6, -1.9e6, -1.5e6, -1.7e6, -1.6e6],
            tone: 5,
          },
        ]}
      />
      <BarChart
        {...args}
        label="Prospectos por etapa"
        stacked
        categories={['Nuevo', 'Conversación', 'Propuesta', 'Cerrado']}
        series={[
          { id: 'fin', label: 'Finanzas', values: [8, 5, 3, 2] },
          { id: 'fit', label: 'Fitness', values: [6, 4, 2, 1] },
        ]}
      />
    </Modes>
  ),
};
