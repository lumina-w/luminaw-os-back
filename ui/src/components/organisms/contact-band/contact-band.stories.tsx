import type { Meta, StoryObj } from '@storybook/react-vite';
import { Button } from '@/components/atoms/button/button';
import { Text } from '@/components/atoms/text/text';
import { Modes } from '@/components/story-kit';
import { ContactBand } from '@/components/organisms/contact-band/contact-band';

const meta = { title: 'Organisms/ContactBand', component: ContactBand } satisfies Meta<
  typeof ContactBand
>;
export default meta;
type Story = StoryObj;

/** The closing call to action of a page. */
export const Default: Story = {
  render: () => (
    <Modes stacked>
      <ContactBand
        eyebrow="Hablemos"
        title="¿Tienes un proyecto en mente?"
        description="Respondemos en un día hábil."
        actions={
          <>
            <Button variant="secondary" icon="logo-whatsapp" href="#wa">
              Escribir por WhatsApp
            </Button>
            <Button icon="calendar-blank" href="#agenda">
              Agendar una llamada
            </Button>
          </>
        }
        details={<Text tone="secondary">hola@luminaw.co</Text>}
      />
      <ContactBand
        tone="inverse"
        title="Empieza hoy"
        actions={
          <Button icon="arrow-right" href="#start">
            Crear cuenta
          </Button>
        }
      />
    </Modes>
  ),
};
