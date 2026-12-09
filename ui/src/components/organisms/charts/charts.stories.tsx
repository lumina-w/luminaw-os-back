import type { Meta, StoryObj } from '@storybook/react-vite';
import { Stat } from '@/components/molecules/stat/stat';
import { BarChart, CohortGrid, LineChart, Sparkline } from '@/components/organisms/charts/charts';
import { Modes } from '@/components/story-kit';

const months = ['Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
const millions = (value: number) => `$${(value / 1_000_000).toFixed(1)}M`;

const meta = {
  title: 'Organisms/Charts',
  component: LineChart,
  args: {
    label: 'Ingresos',
    categoryLabel: 'Mes',
    categories: months,
    series: [
      { id: 'income', label: 'Ingresos', values: [2.1e6, 2.4e6, 2.2e6, 3.1e6, 3.6e6, 4.2e6] },
    ],
  },
} satisfies Meta<typeof LineChart>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Line: Story = {
  render: (args) => (
    <Modes>
      <LineChart {...args} area formatValue={millions} description="Últimos seis meses" />
      <LineChart
        {...args}
        label="Ingresos y gastos"
        formatValue={millions}
        series={[
          { id: 'income', label: 'Ingresos', values: [2.1e6, 2.4e6, 2.2e6, 3.1e6, 3.6e6, 4.2e6] },
          {
            id: 'expenses',
            label: 'Gastos',
            values: [1.2e6, 1.4e6, 1.9e6, 1.5e6, 1.7e6, 1.6e6],
            tone: 5,
          },
        ]}
      />
    </Modes>
  ),
};

export const Bar: Story = {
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

export const SparklineAndCohorts: Story = {
  render: () => (
    <Modes>
      <Stat
        value="$4,2M"
        label="Ingresos del mes"
        note={
          <Sparkline
            values={[2.1, 2.4, 2.2, 3.1, 3.6, 4.2]}
            label="Ingresos, seis meses, al alza"
          />
        }
      />
      <CohortGrid
        label="Retención por cohorte"
        cohortLabel="Cohorte"
        sizeLabel="Cuentas"
        periods={['Mes 0', 'Mes 1', 'Mes 2', 'Mes 3']}
        rows={[
          { label: 'Sep', size: 24, values: [1, 0.8, 0.7, 0.62] },
          { label: 'Oct', size: 31, values: [1, 0.74, 0.66, null] },
          { label: 'Nov', size: 18, values: [1, 0.83, null, null] },
        ]}
      />
    </Modes>
  ),
};
