import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import luminaWIcon from '@/assets/brands/lumina-w/icon-192.png';
import { Logo } from '@/components/molecules/logo/logo';
import { Navbar, type NavbarProps } from '@/components/organisms/navbar/navbar';

const meta = { title: 'Organisms/Navbar', component: Navbar } satisfies Meta<typeof Navbar>;
export default meta;
type Story = StoryObj<typeof Navbar>;

function SurfacePreview({ args, surface }: { args: NavbarProps; surface: 'light' | 'dark' }) {
  const [theme, setTheme] = useState(surface);
  return <Navbar {...args} theme={{ ...args.theme, value: theme, onChange: setTheme }} />;
}

const lumina: NavbarProps = {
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
        { href: '#terracore', label: 'TerraCore' },
        { href: '#okroot', label: 'OKroot' },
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

export const Default = preview(lumina);
