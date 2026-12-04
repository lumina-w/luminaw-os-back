import type { Meta, StoryObj } from '@storybook/react-vite';
import { Logo } from '@/components/molecules/logo/logo';
import luminaIcon from '@/assets/brands/lumina-w/icon-192.png';
import { Sidebar, type SidebarProps } from '@/components/organisms/sidebar/sidebar';

const meta = { title: 'Organisms/Sidebar', component: Sidebar } satisfies Meta<typeof Sidebar>;
export default meta;
type Story = StoryObj<typeof Sidebar>;
const planned = (phase: number) => ({
  badge: `Phase ${phase}`,
  disabled: true,
  disabledReason: `Arrives in phase ${phase}`,
});

/** Mirrors the Lúmina W OS module map, so its icons are reviewed here first. */
const sidebar: SidebarProps = {
  label: 'Sidebar',
  collapseLabel: 'Collapse sidebar',
  expandLabel: 'Expand sidebar',
  profile: { name: 'Valentina Ramírez', meta: 'Administrator' },
  brand: <Logo brand="lumina-w" product="OS" src={luminaIcon} href="/" />,
  groups: [
    {
      label: 'Direction',
      items: [
        { href: '#dashboard', label: 'Executive dashboard', current: true, icon: 'squares-four' },
        { href: '#office', label: 'Virtual office', icon: 'compass' },
        { href: '#objectives', label: 'Objectives', icon: 'paper-plane-tilt' },
        { href: '#tasks', label: 'Tasks', icon: 'check' },
        { href: '#approvals', label: 'Approvals', icon: 'user-check' },
      ],
    },
    {
      label: 'Technology',
      items: [
        { href: '#products', label: 'Products', icon: 'stack' },
        { href: '#engineering', label: 'Engineering', icon: 'hash' },
        { href: '#design', label: 'Design', icon: 'pencil-simple' },
        { href: '#infrastructure', label: 'Infrastructure', icon: 'globe' },
        { href: '#security', label: 'Security', icon: 'shield-check' },
      ],
    },
    {
      label: 'Business',
      items: [
        { href: '#crm', label: 'CRM', icon: 'users' },
        { href: '#sales', label: 'Sales', icon: 'chart-line-up' },
        { href: '#finance', label: 'Finance', icon: 'coin' },
        { href: '#client-projects', label: 'Client projects', icon: 'briefcase', ...planned(2) },
        { href: '#marketing', label: 'Marketing', icon: 'rss', ...planned(5) },
        {
          href: '#customer-success',
          label: 'Customer success',
          icon: 'chat-circle',
          ...planned(5),
        },
      ],
    },
    {
      label: 'Operations',
      items: [
        { href: '#agents', label: 'Agents', icon: 'cpu' },
        { href: '#automations', label: 'Automations', icon: 'clock' },
        { href: '#knowledge', label: 'Knowledge', icon: 'article' },
        { href: '#integrations', label: 'Integrations', icon: 'share-network' },
      ],
    },
    {
      label: 'Administration',
      items: [
        { href: '#users', label: 'Users', icon: 'user-plus' },
        { href: '#audit', label: 'Audit', icon: 'list' },
        { href: '#settings', label: 'Settings', icon: 'gear' },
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
