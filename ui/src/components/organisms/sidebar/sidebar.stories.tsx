import type { Meta, StoryObj } from '@storybook/react-vite';
import { Logo } from '@/components/molecules/logo/logo';
import luminaIcon from '@/assets/brands/lumina-w/icon-192.png';
import { Sidebar, type SidebarProps } from '@/components/organisms/sidebar/sidebar';

const meta = { title: 'Organisms/Sidebar', component: Sidebar } satisfies Meta<typeof Sidebar>;
export default meta;
type Story = StoryObj<typeof Sidebar>;
const planned = { badge: 'Planned', disabled: true, disabledReason: 'Coming in a later release' };

const sidebar: SidebarProps = {
  label: 'Sidebar',
  collapseLabel: 'Collapse sidebar',
  expandLabel: 'Expand sidebar',
  brand: <Logo brand="lumina-w" product="App" src={luminaIcon} href="/" />,
  home: { href: '#home', label: 'Home', current: true, icon: 'house' },
  groups: [
    {
      label: 'Workspace',
      items: [
        { href: '#overview', label: 'Overview', icon: 'squares-four' },
        { href: '#projects', label: 'Projects', icon: 'stack' },
        { href: '#tasks', label: 'Tasks', icon: 'check' },
        { href: '#calendar', label: 'Calendar', icon: 'calendar-blank' },
      ],
    },
    {
      label: 'Team',
      items: [
        { href: '#members', label: 'Members', icon: 'users' },
        { href: '#invitations', label: 'Invitations', icon: 'user-plus' },
        { href: '#approvals', label: 'Approvals', icon: 'user-check' },
      ],
    },
    {
      label: 'Reports',
      items: [
        { href: '#activity', label: 'Activity', icon: 'chart-line-up' },
        { href: '#revenue', label: 'Revenue', icon: 'coin' },
        { href: '#forecasts', label: 'Forecasts', icon: 'cpu', ...planned },
      ],
    },
    {
      label: 'Settings',
      items: [
        { href: '#general', label: 'General', icon: 'gear' },
        { href: '#integrations', label: 'Integrations', icon: 'share-network' },
        { href: '#audit-log', label: 'Audit log', icon: 'list' },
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
