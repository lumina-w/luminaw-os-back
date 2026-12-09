import type { Meta, StoryObj } from '@storybook/react-vite';
import { Stat } from '@/components/molecules/stat/stat';
import { Sparkline } from '@/components/organisms/sparkline/sparkline';
import { Modes } from '@/components/story-kit';

const meta = { title: 'Organisms/Sparkline', component: Sparkline } satisfies Meta<
  typeof Sparkline
>;
export default meta;
type Story = StoryObj;

/** A trend without axes, beside a figure. */
export const Default: Story = {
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
    </Modes>
  ),
};
