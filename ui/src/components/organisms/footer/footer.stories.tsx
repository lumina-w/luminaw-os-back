import type { Meta, StoryObj } from '@storybook/react-vite';
import wavivalLogo from '@/assets/brands/wavival/logo.webp';
import { Text } from '@/components/atoms/text/text';
import { IconButton } from '@/components/atoms/button/button';
import { Input } from '@/components/atoms/form/form';
import { TextLink } from '@/components/atoms/text-link/text-link';
import { Field } from '@/components/molecules/field/field';
import { SocialLinks } from '@/components/molecules/social-links/social-links';
import { Footer, type FooterProps } from '@/components/organisms/footer/footer';

const meta = { title: 'Organisms/Footer', component: Footer } satisfies Meta<typeof Footer>;
export default meta;
type Story = StoryObj<typeof Footer>;

const example: FooterProps = {
  variant: 'wavival',
  brand: (
    <a href="/" aria-label="Home">
      <img src={wavivalLogo} alt="" width="64" height="48" style={{ objectFit: 'contain' }} />
    </a>
  ),
  description: 'Acme builds example products. This is placeholder copy for the footer description.',
  social: (
    <SocialLinks
      label="Social profiles"
      links={[
        {
          href: 'https://example.com/instagram',
          label: 'Acme on Instagram',
          icon: 'logo-instagram',
        },
        { href: 'https://example.com/tiktok', label: 'Acme on TikTok', icon: 'logo-tiktok' },
        { href: 'https://example.com/linkedin', label: 'Acme on LinkedIn', icon: 'logo-linkedin' },
        { href: 'https://example.com/github', label: 'Acme on GitHub', icon: 'logo-github' },
      ]}
    />
  ),
  groups: [
    {
      title: 'Navigation',
      links: [
        { href: '/projects', label: 'Projects' },
        { href: '/services', label: 'Services' },
        { href: '/stack', label: 'Stack' },
        { href: '/about', label: 'About' },
        { href: '/contact', label: 'Contact' },
      ],
    },
    {
      title: 'Resources',
      links: [
        { href: 'https://example.com/repositories', label: 'Repositories', external: true },
        { href: '/uses', label: 'Tools' },
        { href: 'https://example.com/blog', label: 'Blog', external: true },
        { href: '/privacy', label: 'Privacy' },
      ],
    },
  ],
  feature: (
    <>
      <Text variant="body-sm">A short feature blurb with a link to a related example site.</Text>
      <TextLink href="https://example.com" target="_blank">
        Visit example.com
      </TextLink>
    </>
  ),
  newsletter: (
    <form className="grid gap-3" onSubmit={(event) => event.preventDefault()}>
      <Text as="p" variant="heading-sm">
        Get updates by email
      </Text>
      <Field label="Email" required>
        {(control) => (
          <Input {...control} type="email" autoComplete="email" placeholder="you@example.com" />
        )}
      </Field>
      <IconButton type="submit" icon="paper-plane-tilt" label="Subscribe" />
    </form>
  ),
  wordmark: 'acme',
  bottom: (
    <>
      <Text as="span" variant="caption-sm" tone="secondary">
        © {new Date().getFullYear()} Acme
      </Text>
      <Text as="span" variant="caption-sm" tone="secondary">
        Made with care
      </Text>
    </>
  ),
};

export const Default: Story = {
  render: () => (
    <div className="grid gap-4">
      {(['light', 'dark'] as const).map((surface) => (
        <section key={surface} aria-label={`Footer ${surface}`} data-surface={surface}>
          <Footer {...example} />
        </section>
      ))}
    </div>
  ),
};
