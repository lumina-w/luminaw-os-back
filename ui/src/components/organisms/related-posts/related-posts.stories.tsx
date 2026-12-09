import type { Meta, StoryObj } from '@storybook/react-vite';
import { Modes } from '@/components/story-kit';
import { RelatedPosts } from '@/components/organisms/related-posts/related-posts';
import logo from '@/assets/brands/wavival/logo.webp';

const meta = { title: 'Organisms/RelatedPosts', component: RelatedPosts } satisfies Meta<
  typeof RelatedPosts
>;
export default meta;
type Story = StoryObj;

const image = { src: logo, alt: 'Captura de ejemplo' };

const facts = [
  { id: 'date', children: '9 dic 2026', icon: 'calendar-blank' as const },
  { id: 'time', children: '8 min de lectura', icon: 'clock' as const },
];

/** Further reading after the article. */
export const Default: Story = {
  render: () => (
    <Modes stacked>
      <RelatedPosts
        title="Sigue leyendo"
        items={[
          { id: '1', title: 'Llaves de API que se pueden rotar', href: '#1', image, meta: facts },
          { id: '2', title: 'Errores que no filtran datos', href: '#2', image, meta: facts },
          { id: '3', title: 'Auditoría sin ruido', href: '#3', image, meta: facts },
        ]}
      />
    </Modes>
  ),
};
