import type { Meta, StoryObj } from '@storybook/react-vite';
import { Modes } from '@/components/story-kit';
import { AuthorCard } from '@/components/organisms/author-card/author-card';

const meta = { title: 'Organisms/AuthorCard', component: AuthorCard } satisfies Meta<
  typeof AuthorCard
>;
export default meta;
type Story = StoryObj;

/** Who wrote the article, with a short bio and links. */
export const Default: Story = {
  render: () => (
    <Modes stacked>
      <AuthorCard
        label="Escrito por"
        name="Ana Restrepo"
        headline="Fundadora de Lúmina W, backend y AppSec"
        bio="Escribe sobre APIs, seguridad de aplicaciones y producto B2B desde Medellín."
        href="#autora"
        linksLabel="Ana en la web"
        links={[
          { href: 'https://github.com', label: 'GitHub', icon: 'logo-github' },
          { href: 'https://linkedin.com', label: 'LinkedIn', icon: 'logo-linkedin' },
        ]}
      />
    </Modes>
  ),
};
