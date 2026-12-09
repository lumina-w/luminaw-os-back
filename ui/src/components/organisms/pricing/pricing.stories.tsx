import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { Button } from '@/components/atoms/button/button';
import { Text } from '@/components/atoms/text/text';
import { Modes } from '@/components/story-kit';
import { Price } from '@/components/atoms/price/price';
import { SegmentedFilter } from '@/components/molecules/segmented-filter/segmented-filter';
import { Pricing } from '@/components/organisms/pricing/pricing';

const meta = { title: 'Organisms/Pricing', component: Pricing } satisfies Meta<typeof Pricing>;
export default meta;
type Story = StoryObj;

function PricingDemo() {
  const [period, setPeriod] = useState('month');
  const yearly = period === 'year';
  return (
    <Pricing
      eyebrow="Planes"
      title="Precios claros"
      controls={
        <SegmentedFilter
          label="Periodo de cobro"
          value={period}
          onValueChange={setPeriod}
          options={[
            { value: 'month', label: 'Mensual' },
            { value: 'year', label: 'Anual' },
          ]}
        />
      }
      footnote="Los precios incluyen IVA."
      plans={[
        {
          id: 'start',
          name: 'Inicial',
          description: 'Para equipos pequeños.',
          price: (
            <Price
              amount={yearly ? 4500000 : 450000}
              currency="COP"
              period={yearly ? 'año' : 'mes'}
            />
          ),
          features: ['3 usuarios', 'Soporte por correo'],
          action: (
            <Button variant="secondary" icon="arrow-right" href="#start">
              Empezar
            </Button>
          ),
        },
        {
          id: 'team',
          name: 'Equipo',
          badge: 'Recomendado',
          highlighted: true,
          description: 'Para equipos que venden todos los días.',
          price: (
            <Price
              amount={yearly ? 9000000 : 900000}
              currency="COP"
              period={yearly ? 'año' : 'mes'}
            />
          ),
          priceNote: yearly ? 'Dos meses gratis' : undefined,
          features: ['10 usuarios', 'Automatizaciones', 'Soporte prioritario'],
          action: (
            <Button icon="arrow-right" href="#team">
              Elegir Equipo
            </Button>
          ),
        },
        {
          id: 'company',
          name: 'Empresa',
          description: 'Volumen y acuerdos a medida.',
          price: <Text variant="heading-sm">A medida</Text>,
          features: ['Usuarios ilimitados', 'Acuerdo de nivel de servicio'],
          action: (
            <Button variant="secondary" icon="calendar-blank" href="#sales">
              Hablar con ventas
            </Button>
          ),
        },
      ]}
    />
  );
}

/** Plans side by side, the recommended one marked, with a billing period switch. */
export const Default: Story = {
  render: () => (
    <Modes stacked>
      <PricingDemo />
    </Modes>
  ),
};
