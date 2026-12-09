import type { Meta, StoryObj } from '@storybook/react-vite';
import { Modes } from '@/components/story-kit';
import { Statement } from '@/components/organisms/statement/statement';

const meta = { title: 'Organisms/Statement', component: Statement } satisfies Meta<
  typeof Statement
>;
export default meta;
type Story = StoryObj;

/** A large claim between sections, on the page surface or inverse. */
export const Default: Story = {
  render: () => (
    <Modes stacked>
      <Statement
        eyebrow="Manifiesto"
        title="El software de una empresa pequeña merece el mismo cuidado que el de un banco."
      >
        <p>Seguridad desde el primer día, no cuando ya hubo un incidente.</p>
      </Statement>
      <Statement
        tone="inverse"
        align="center"
        title="Cada semana sin sistema es una venta perdida."
      />
    </Modes>
  ),
};
