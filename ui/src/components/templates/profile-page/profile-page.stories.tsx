import type { Meta, StoryObj } from '@storybook/react-vite';
import { Avatar } from '@/components/atoms/avatar/avatar';
import { Row } from '@/components/molecules/row/row';
import { SectionCard } from '@/components/molecules/section-card/section-card';
import { PageHeader } from '@/components/organisms/page-header/page-header';
import { StatGrid } from '@/components/organisms/stat-grid/stat-grid';
import { Modes } from '@/components/story-kit';
import { ProfilePage } from '@/components/templates/profile-page/profile-page';

const meta = {
  title: 'Templates/ProfilePage',
  component: ProfilePage,
  parameters: { layout: 'fullscreen' },
  args: { header: null, children: null },
} satisfies Meta<typeof ProfilePage>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Header with avatar and figures, the person's content and a side column. */
export const Default: Story = {
  render: () => (
    <Modes stacked>
      <ProfilePage
        header={
          <PageHeader
            size="hero"
            media={<Avatar name="Ana Restrepo" size="xl" />}
            title="Ana Restrepo"
            description="Backend y AppSec."
            stats={
              <StatGrid
                framed={false}
                items={[
                  { value: '24', label: 'Artículos' },
                  { value: '3', label: 'Series' },
                ]}
              />
            }
          />
        }
        aside={
          <SectionCard title="Sobre mí">
            <Row label="Ciudad">Medellín</Row>
          </SectionCard>
        }
      >
        <SectionCard title="Artículos">
          <Row label="Seguridad">Cómo revisar los permisos de una API</Row>
        </SectionCard>
      </ProfilePage>
    </Modes>
  ),
};
