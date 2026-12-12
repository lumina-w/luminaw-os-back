import type { Meta, StoryObj } from '@storybook/react-vite';
import { Modes } from '@/components/story-kit';
import { Invitation } from '@/components/organisms/invitation/invitation';
import { SignUpForm } from '@/components/organisms/sign-up-form/sign-up-form';

const meta = { title: 'Organisms/Invitation', component: Invitation } satisfies Meta<
  typeof Invitation
>;
export default meta;
type Story = StoryObj;

/** The landing of an invitation link, valid and expired. */
export const Default: Story = {
  render: () => (
    <Modes stacked>
      <Invitation
        status="valid"
        inviter={{ name: 'Ana Restrepo' }}
        title="Ana Restrepo te invitó a Lúmina W OS"
        description="Crea tu cuenta para aceptar la invitación."
        facts={[
          { id: 'role', label: 'Rol', value: 'Comercial' },
          { id: 'expires', label: 'Vence', value: '12 dic 2026' },
        ]}
      >
        <SignUpForm
          onSubmit={() => undefined}
          labels={{
            name: 'Nombre',
            namePlaceholder: 'Tu nombre',
            email: 'Correo',
            emailPlaceholder: 'tu@luminaw.co',
            password: 'Contraseña',
            passwordPlaceholder: 'Mínimo 12 caracteres',
            passwordHelper: (min) => `Al menos ${min} caracteres.`,
            confirmPassword: 'Confirmar contraseña',
            confirmPasswordPlaceholder: 'Repite la contraseña',
            revealPassword: 'Mostrar contraseña',
            submit: 'Aceptar invitación',
            pending: 'Creando cuenta',
            fillRequired: 'Completa los campos obligatorios.',
            invalidEmail: 'Escribe un correo válido.',
            passwordTooShort: (min) => `Usa al menos ${min} caracteres.`,
            passwordMismatch: 'Las contraseñas no coinciden.',
          }}
        />
      </Invitation>
      <Invitation
        status="expired"
        title="Invitación"
        unavailable={{
          title: 'Esta invitación venció',
          description: 'Pide a quien te invitó que te envíe una nueva.',
        }}
      />
    </Modes>
  ),
};
