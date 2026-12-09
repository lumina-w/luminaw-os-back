import type { Meta, StoryObj } from '@storybook/react-vite';
import { CohortGrid } from '@/components/organisms/cohort-grid/cohort-grid';
import { Modes } from '@/components/story-kit';

const meta = { title: 'Organisms/CohortGrid', component: CohortGrid } satisfies Meta<
  typeof CohortGrid
>;
export default meta;
type Story = StoryObj;

/** Share of each monthly cohort still active, period by period. */
export const Default: Story = {
  render: () => (
    <Modes>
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
