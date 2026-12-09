import type { Meta, StoryObj } from '@storybook/react-vite';
import { Modes } from '@/components/story-kit';
import { Newsletter } from '@/components/organisms/newsletter/newsletter';

const meta = { title: 'Organisms/Newsletter', component: Newsletter } satisfies Meta<
  typeof Newsletter
>;
export default meta;
type Story = StoryObj;

const newsletterLabels = {
  title: 'Un correo al mes',
  description: 'Lo que aprendimos construyendo software B2B, sin relleno.',
  email: 'Correo',
  placeholder: 'tu@empresa.co',
  submit: 'Suscribirme',
  pending: 'Suscribiendo',
  success: 'Revisa tu correo para confirmar la suscripción.',
  invalidEmail: 'Escribe un correo válido.',
};

/** Email sign-up and its confirmed state; it adapts to the width it is given. */
export const Default: Story = {
  render: () => (
    <Modes stacked>
      <Newsletter
        labels={newsletterLabels}
        onSubmit={() => undefined}
        note="Puedes darte de baja cuando quieras."
      />
      <div style={{ maxWidth: '22rem' }}>
        <Newsletter labels={newsletterLabels} onSubmit={() => undefined} />
      </div>
      <Newsletter labels={newsletterLabels} status="success" onSubmit={() => undefined} />
    </Modes>
  ),
};
