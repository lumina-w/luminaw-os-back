import type { Meta, StoryObj } from '@storybook/react-vite';
import { Figure } from '@/components/molecules/figure/figure';
import { ShareActions } from '@/components/molecules/share-actions/share-actions';
import { Modes } from '@/components/story-kit';
import { ArticleHeader } from '@/components/organisms/article-header/article-header';
import logo from '@/assets/brands/wavival/logo.webp';

const meta = { title: 'Organisms/ArticleHeader', component: ArticleHeader } satisfies Meta<
  typeof ArticleHeader
>;
export default meta;
type Story = StoryObj;

const author = { name: 'Ana Restrepo', href: '#autora', meta: 'Backend y AppSec' };

const facts = [
  { id: 'date', children: '9 dic 2026', icon: 'calendar-blank' as const },
  { id: 'time', children: '8 min de lectura', icon: 'clock' as const },
];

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

/** The title block of an article: category, title, standfirst, author, facts, share and cover. */
export const Default: Story = {
  render: () => (
    <Modes stacked>
      <ArticleHeader
        category={{ label: 'Seguridad', href: '#seguridad' }}
        title="Limitar peticiones sin castigar a quien paga"
        description="Cómo separar el tráfico de clientes del abuso con cuotas por llave y una ventana deslizante."
        author={author}
        meta={facts}
        actions={share}
        cover={<Figure src={logo} alt="Portada" ratio="16/9" />}
      />
    </Modes>
  ),
};
