import type { Meta, StoryObj } from '@storybook/react-vite';
import { Button } from '@/components/atoms/button/button';
import { Figure } from '@/components/molecules/figure/figure';
import { Modes } from '@/components/story-kit';
import logo from '@/assets/brands/wavival/logo.webp';
import { ProductFeature } from '@/components/organisms/product-feature/product-feature';

const meta = { title: 'Organisms/ProductFeature', component: ProductFeature } satisfies Meta<
  typeof ProductFeature
>;
export default meta;
type Story = StoryObj;

/** One capability beside its visual; `reverse` alternates sections. */
export const Default: Story = {
  render: () => (
    <Modes stacked>
      <ProductFeature
        index={2}
        eyebrow="CRM"
        title="Cada seguimiento a tiempo"
        description="La agenda te muestra a quién escribir hoy y qué quedó pendiente."
        points={['Recordatorios por etapa', 'Historial por contacto', 'Plantillas de mensajes']}
        actions={
          <Button variant="secondary" icon="arrow-right" href="#crm">
            Ver el CRM
          </Button>
        }
        media={<Figure src={logo} alt="Agenda de seguimientos" ratio="4/3" />}
      />
      <ProductFeature
        reverse
        title="Ventas con su tasa del día"
        description="Montos en USD y COP con la TRM de cada día."
        media={<Figure src={logo} alt="Ventas" ratio="4/3" />}
      />
    </Modes>
  ),
};
