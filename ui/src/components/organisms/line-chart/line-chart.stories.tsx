import type { Meta, StoryObj } from '@storybook/react-vite';
import { LineChart } from '@/components/organisms/line-chart/line-chart';
import { Modes } from '@/components/story-kit';

const months = ['Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
const millions = (value: number) => `$${(value / 1_000_000).toFixed(1)}M`;

const meta = {
  title: 'Organisms/LineChart',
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

/** One series with its area, or several lines with a legend. */
export const Default: Story = {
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
