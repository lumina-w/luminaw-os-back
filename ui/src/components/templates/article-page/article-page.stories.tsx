import type { Meta, StoryObj } from '@storybook/react-vite';
import { Avatar } from '@/components/atoms/avatar/avatar';
import { ProgressBar } from '@/components/atoms/progress-bar/progress-bar';
import { Text } from '@/components/atoms/text/text';
import { TextLink } from '@/components/atoms/text-link/text-link';
import { SectionCard } from '@/components/molecules/section-card/section-card';
import { PageHeader } from '@/components/organisms/page-header/page-header';
import { Modes } from '@/components/story-kit';
import { ArticlePage } from '@/components/templates/article-page/article-page';

const meta = {
  title: 'Templates/ArticlePage',
  component: ArticlePage,
  parameters: { layout: 'fullscreen' },
  args: { header: null, children: null },
} satisfies Meta<typeof ArticlePage>;
export default meta;
type Story = StoryObj<typeof meta>;

const header = (
  <PageHeader
    size="hero"
    eyebrow="Seguridad"
    title="Cómo revisar los permisos de una API"
    description="Una lista corta para antes de cada lanzamiento."
    meta={
      <Text variant="caption" tone="secondary">
        9 de diciembre de 2026 · 6 min
      </Text>
    }
  />
);
const body = (
  <div className="grid gap-4">
    <Text>Empieza por los endpoints que escriben datos y anota quién puede llamarlos.</Text>
    <Text>Luego revisa los que leen datos de otras personas y cómo filtran por dueño.</Text>
  </div>
);

/** Every region: progress, header, contents rail, body, side rail and what follows. */
export const Default: Story = {
  render: () => (
    <Modes stacked>
      <ArticlePage
        progress={<ProgressBar value={40} label="Progreso de lectura" />}
        header={header}
        toc={
          <SectionCard title="Contenido" level={2}>
            <TextLink href="#write">Endpoints que escriben</TextLink>
            <TextLink href="#read">Endpoints que leen</TextLink>
          </SectionCard>
        }
        aside={
          <SectionCard title="Autora">
            <Avatar name="Ana Restrepo" />
            <Text variant="body-sm" tone="secondary">
              Ana Restrepo, backend y AppSec.
            </Text>
          </SectionCard>
        }
        after={<SectionCard title="Comentarios">{body}</SectionCard>}
      >
        {body}
      </ArticlePage>
    </Modes>
  ),
};

/** Only the header and the body, in one reading column. */
export const BodyOnly: Story = {
  render: () => (
    <Modes stacked>
      <ArticlePage header={header}>{body}</ArticlePage>
    </Modes>
  ),
};
