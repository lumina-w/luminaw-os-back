import type { Meta, StoryObj } from '@storybook/react-vite';
import { Button } from '@/components/atoms/button/button';
import { Figure } from '@/components/molecules/figure/figure';
import { Modes } from '@/components/story-kit';
import logo from '@/assets/brands/wavival/logo.webp';
import { Stat } from '@/components/molecules/stat/stat';
import { Hero } from '@/components/organisms/hero/hero';

const meta = { title: 'Organisms/Hero', component: Hero } satisfies Meta<typeof Hero>;
export default meta;
type Story = StoryObj;

const actions = (
  <>
    <Button variant="secondary" icon="briefcase" href="#work">
      Ver proyectos
    </Button>
    <Button icon="calendar-blank" href="#agenda">
      Agendar una llamada
    </Button>
  </>
);

/** With a visual it splits in two columns; without one it can sit centred. */
export const Default: Story = {
  render: () => (
    <Modes stacked>
      <Hero
        eyebrow="Backend y AppSec"
        title="APIs seguras para productos que crecen"
        description="Diseño y construyo backends que pasan una auditoría y siguen siendo fáciles de cambiar."
        actions={actions}
        media={<Figure src={logo} alt="Retrato" ratio="4/5" accentBar />}
        proof={
          <div style={{ display: 'flex', gap: 'var(--w-space-8)', flexWrap: 'wrap' }}>
            <Stat value="12" label="Productos en producción" size="sm" />
            <Stat value="0" label="Incidentes críticos" size="sm" />
          </div>
        }
      />
      <Hero
        align="center"
        title="El sistema operativo de tu empresa"
        description="Clientes, ventas, proyectos y agentes en un solo lugar."
        actions={actions}
      />
    </Modes>
  ),
};
