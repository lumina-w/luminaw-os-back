import type { Meta, StoryObj } from '@storybook/react-vite';
import { Modes } from '@/components/story-kit';
import logo from '@/assets/brands/wavival/logo.webp';
import { ProjectGrid } from '@/components/organisms/project-grid/project-grid';

const meta = { title: 'Organisms/ProjectGrid', component: ProjectGrid } satisfies Meta<
  typeof ProjectGrid
>;
export default meta;
type Story = StoryObj;

const image = { src: logo, alt: 'Captura de ejemplo' };

/** Projects as image cards; the first one can span the row. */
export const Default: Story = {
  render: () => (
    <Modes stacked>
      <ProjectGrid
        featuredFirst
        items={[
          {
            id: '1',
            title: 'TerraCore',
            href: '#1',
            image,
            meta: '2026 · ERP agrícola',
            description: 'Registro de campo sin conexión.',
            tags: ['Django', 'React'],
          },
          {
            id: '2',
            title: 'OKroot',
            href: '#2',
            image,
            meta: '2026 · Seguridad',
            tags: ['Node', 'AppSec'],
          },
          {
            id: '3',
            title: 'NullBreach',
            href: '#3',
            image,
            meta: '2025 · Portafolio',
            tags: ['AppSec'],
          },
        ]}
      />
    </Modes>
  ),
};
