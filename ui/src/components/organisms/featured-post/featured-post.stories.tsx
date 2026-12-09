import type { Meta, StoryObj } from '@storybook/react-vite';
import { Modes } from '@/components/story-kit';
import { FeaturedPost } from '@/components/organisms/featured-post/featured-post';
import logo from '@/assets/brands/wavival/logo.webp';

const meta = { title: 'Organisms/FeaturedPost', component: FeaturedPost } satisfies Meta<
  typeof FeaturedPost
>;
export default meta;
type Story = StoryObj;

const image = { src: logo, alt: 'Captura de ejemplo' };

const author = { name: 'Ana Restrepo', href: '#autora', meta: 'Backend y AppSec' };

const facts = [
  { id: 'date', children: '9 dic 2026', icon: 'calendar-blank' as const },
  { id: 'time', children: '8 min de lectura', icon: 'clock' as const },
];

/** The lead story of a blog home, with image or generative art. */
export const Default: Story = {
  render: () => (
    <Modes stacked>
      <FeaturedPost
        eyebrow="Destacado"
        title="Limitar peticiones sin castigar a quien paga"
        href="#post"
        description="Cuotas por llave, ventana deslizante y respuestas que explican cuándo volver."
        image={image}
        author={author}
        meta={facts}
        readLabel="Leer el artículo"
      />
    </Modes>
  ),
};
