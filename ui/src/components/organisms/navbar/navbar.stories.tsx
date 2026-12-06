import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import luminaWIcon from '@/assets/brands/lumina-w/icon-192.png';
import { IconButton } from '@/components/atoms/button/button';
import { Tooltip } from '@/components/atoms/tooltip/tooltip';
import { Logo } from '@/components/molecules/logo/logo';
import { Navbar, type NavbarProps } from '@/components/organisms/navbar/navbar';
import { ModuleSearch } from '@/components/organisms/module-search/module-search';
import { moduleSearchExample } from '@/components/organisms/module-search/module-search-example';

const meta = { title: 'Organisms/Navbar', component: Navbar } satisfies Meta<typeof Navbar>;
export default meta;
type Story = StoryObj<typeof Navbar>;

function SurfacePreview({ args, surface }: { args: NavbarProps; surface: 'light' | 'dark' }) {
  const [theme, setTheme] = useState(surface);
  return <Navbar {...args} theme={{ ...args.theme, value: theme, onChange: setTheme }} />;
}

const example: NavbarProps = {
  brand: <Logo brand="lumina-w" src={luminaWIcon} href="/" />,
  label: 'Main navigation',
  openLabel: 'Open menu',
  closeLabel: 'Close menu',
  cta: { href: '#contact', label: 'Contact', icon: 'envelope' },
  language: { code: 'EN', language: 'English', lang: 'en', href: '#english' },
  theme: { value: 'light', label: 'Toggle color theme', onChange: () => {} },
  links: [
    { href: '#services', label: 'Services', current: true },
    {
      label: 'Products',
      items: [
        { href: '#project-alpha', label: 'Project Alpha' },
        { href: '#project-beta', label: 'Project Beta' },
      ],
    },
    { href: '#about', label: 'About' },
  ],
};

function preview(args: NavbarProps): Story {
  return {
    render: () => (
      <div className="grid gap-4">
        {(['light', 'dark'] as const).map((surface) => (
          <section key={surface} aria-label={`${surface} surface`} data-surface={surface}>
            <SurfacePreview args={args} surface={surface} />
          </section>
        ))}
      </div>
    ),
  };
}

export const Default = preview(example);

/** Signed-in app: search and the account icon menu (Profile, Sign out) replace the CTA. */
export const SignedIn = preview({
  ...example,
  cta: undefined,
  links: [],
  search: <ModuleSearch {...moduleSearchExample} shortcut={false} />,
  account: {
    label: 'Alex Rivera',
    items: [
      { label: 'Profile', href: '#profile' },
      { label: 'Sign out', danger: true, onSelect: () => {} },
    ],
  },
});

/** Signed-in app with an identity: the avatar, name and role open the account menu. */
export const SignedInIdentity = preview({
  ...example,
  cta: undefined,
  links: [],
  account: {
    label: 'Account',
    identity: { name: 'Alex Rivera', detail: 'Owner' },
    items: [
      { label: 'Profile', href: '#profile' },
      { label: 'Sign out', danger: true, onSelect: () => {} },
    ],
  },
});

/** Signed-in app with a sync indicator: changes waiting to upload, sent on click. */
export const SignedInSyncStatus = preview({
  ...example,
  cta: undefined,
  links: [],
  status: (
    <Tooltip content="3 changes waiting to sync" kind="label">
      <IconButton icon="cloud-arrow-up" label="3 changes waiting to sync" count={3} />
    </Tooltip>
  ),
  search: <ModuleSearch {...moduleSearchExample} shortcut={false} />,
  account: { label: 'Alex Rivera', items: [{ label: 'Profile', href: '#profile' }] },
});
