import { Badge } from '@/components/atoms/badge/badge';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { Avatar } from '@/components/atoms/avatar/avatar';
import { Button } from '@/components/atoms/button/button';
import { Text } from '@/components/atoms/text/text';
import { Modes } from '@/components/story-kit';
import { PageHeader } from '@/components/organisms/page-header/page-header';
import { StatGrid } from '@/components/organisms/stat-grid/stat-grid';

const meta = {
  title: 'Organisms/PageHeader',
  component: PageHeader,
  args: { title: 'Clientes' },
} satisfies Meta<typeof PageHeader>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Only the title is required; every other part appears when passed. */
export const Default: Story = {
  render: () => (
    <Modes stacked>
      <PageHeader
        eyebrow="Comercial"
        title="Clientes"
        description="Empresas con las que trabajas y su estado."
        actions={<Button icon="plus">Crear cliente</Button>}
      />
      <PageHeader title="Solo el título" level={2} />
    </Modes>
  ),
};

/** Public header with media, meta and stats (author and profile pages). */
export const Hero: Story = {
  render: () => (
    <Modes stacked>
      <PageHeader
        size="hero"
        media={<Avatar name="Ana Restrepo" size="xl" />}
        title="Ana Restrepo"
        description="Backend y AppSec. Escribe sobre seguridad en APIs."
        meta={
          <>
            <Badge variant="subtle">Seguridad</Badge>
            <Text variant="caption" tone="secondary">
              Medellín
            </Text>
          </>
        }
        actions={
          <Button variant="secondary" icon="user-plus">
            Seguir
          </Button>
        }
        stats={
          <StatGrid
            framed={false}
            items={[
              { value: '24', label: 'Artículos' },
              { value: '1,2k', label: 'Lectores' },
              { value: '3', label: 'Series' },
            ]}
          />
        }
      />
    </Modes>
  ),
};
