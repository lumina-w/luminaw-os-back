import type { Meta, StoryObj } from '@storybook/react-vite';
import { Logo } from '@/components/molecules/logo/logo';
import luminaIcon from '@/assets/brands/lumina-w/icon-192.png';
import { Sidebar, type SidebarProps } from '@/components/organisms/sidebar/sidebar';

const meta = { title: 'Organisms/Sidebar', component: Sidebar } satisfies Meta<typeof Sidebar>;
export default meta;
type Story = StoryObj<typeof Sidebar>;
const sidebar: SidebarProps = {
  label: 'Navegación principal',
  collapseLabel: 'Colapsar menú',
  expandLabel: 'Expandir menú',
  profile: { name: 'Valentina Ramírez', meta: 'Administradora' },
  brand: <Logo brand="lumina-w" product="OS" src={luminaIcon} href="/" />,
  groups: [
    {
      label: 'General',
      items: [
        { href: '#inicio', label: 'Inicio', current: true, icon: 'compass' },
        { href: '#actividad', label: 'Actividad', icon: 'chart-line-up' },
      ],
    },
    {
      label: 'Administración',
      items: [
        { href: '#equipo', label: 'Equipo', icon: 'users' },
        { href: '#ajustes', label: 'Ajustes', icon: 'gear' },
        {
          href: '#marketing',
          label: 'Marketing',
          icon: 'rss',
          badge: 'Planeado',
          disabled: true,
          disabledReason: 'Llega en la fase 5',
        },
      ],
    },
  ],
};
export const Default: Story = {
  render: () => (
    <div className="grid gap-4">
      {(['light', 'dark'] as const).map((surface) => (
        <section key={surface} data-surface={surface} aria-label={`${surface} surface`}>
          <Sidebar {...sidebar} />
        </section>
      ))}
    </div>
  ),
};
