import type { Meta, StoryObj } from '@storybook/react-vite';
import { ShareActions } from '@/components/molecules/share-actions/share-actions';
import { Modes } from '@/components/story-kit';

const meta = { title: 'Molecules/ShareActions', component: ShareActions } satisfies Meta<
  typeof ShareActions
>;
export default meta;
type Story = StoryObj;

const share = (
  <ShareActions
    url="https://blog.luminaw.co/rate-limiting"
    title="Limitar peticiones sin castigar a quien paga"
    label="Compartir el artículo"
    targets={[
      { network: 'linkedin', label: 'Compartir en LinkedIn' },
      { network: 'x', label: 'Compartir en X' },
      { network: 'whatsapp', label: 'Compartir por WhatsApp' },
    ]}
    copyLabel="Copiar enlace"
    copiedLabel="Enlace copiado"
    nativeLabel="Compartir"
  />
);

/** Share links per network, copy the link, and the native share sheet where there is one. */
export const Default: Story = {
  render: () => <Modes stacked>{share}</Modes>,
};
