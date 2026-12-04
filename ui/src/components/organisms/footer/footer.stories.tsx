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

const wavival: FooterProps = {
  variant: 'wavival',
  brand: (
    <a href="/" aria-label="wavival.dev home">
      <img src={wavivalLogo} alt="" width="64" height="48" style={{ objectFit: 'contain' }} />
    </a>
  ),
  description:
    'Desarrolladora de software y marketing digital. Herramientas que le ahorran tiempo a tu negocio y lo ayudan a vender.',
  social: (
    <SocialLinks
      label="Social profiles"
      links={[
        {
          href: 'https://instagram.com/wavival_dev',
          label: 'Instagram de Valentina Ramírez',
          icon: 'logo-instagram',
        },
        {
          href: 'https://www.tiktok.com/@wavival_dev',
          label: 'TikTok de Valentina Ramírez',
          icon: 'logo-tiktok',
        },
        {
          href: 'https://linkedin.com/in/wavival',
          label: 'LinkedIn de Valentina Ramírez',
          icon: 'logo-linkedin',
        },
        {
          href: 'https://github.com/wavival',
          label: 'GitHub de Valentina Ramírez',
          icon: 'logo-github',
        },
      ]}
    />
  ),
  groups: [
    {
      title: 'Navegación',
      links: [
        { href: '/projects', label: 'Proyectos' },
        { href: '/services', label: 'Servicios' },
        { href: '/stack', label: 'Stack' },
        { href: '/about', label: 'Sobre mí' },
        { href: '/contact', label: 'Contacto' },
      ],
    },
    {
      title: 'Recursos',
      links: [
        {
          href: 'https://github.com/wavival?tab=repositories',
          label: 'Repositorios',
          external: true,
        },
        { href: '/uses', label: 'Herramientas' },
        { href: 'https://blog.luminaw.co', label: 'Blog W', external: true },
        { href: '/privacy', label: 'Privacidad' },
      ],
    },
  ],
  feature: (
    <>
      <Text variant="body-sm">
        Software a medida, construido para durar. Y Lúmina W, mi empresa de software.
      </Text>
      <TextLink href="https://luminaw.co" target="_blank">
        Descubrir Lúmina W
      </TextLink>
    </>
  ),
  newsletter: (
    <form className="grid gap-3" onSubmit={(event) => event.preventDefault()}>
      <Text as="p" variant="heading-sm">
        Recibe novedades por correo
      </Text>
      <Field label="Correo electrónico" required>
        {(control) => <Input {...control} type="email" autoComplete="email" />}
      </Field>
      <IconButton type="submit" icon="paper-plane-tilt" label="Suscribirme" />
    </form>
  ),
  wordmark: 'wavival.dev',
  bottom: (
    <>
      <Text as="span" variant="caption-sm" tone="secondary">
        © {new Date().getFullYear()} Valentina Ramírez
      </Text>
      <Text as="span" variant="caption-sm" tone="secondary">
        Hecho en Colombia{' '}
        <span role="img" aria-label="Colombia">
          🇨🇴
        </span>
      </Text>
    </>
  ),
};

export const Default: Story = {
  render: () => (
    <div className="grid gap-4">
      {[wavival].map((args) => (
        <div className="grid gap-4" key="wavival">
          {(['light', 'dark'] as const).map((surface) => (
            <section key={surface} aria-label={`Wavival ${surface}`} data-surface={surface}>
              <Footer {...args} />
            </section>
          ))}
        </div>
      ))}
    </div>
  ),
};
