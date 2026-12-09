import type { Meta, StoryObj } from '@storybook/react-vite';
import luminaWIcon from '@/assets/brands/lumina-w/icon-192.png';
import { Button } from '@/components/atoms/button/button';
import { Breadcrumbs } from '@/components/molecules/breadcrumbs/breadcrumbs';
import { EmptyState } from '@/components/molecules/empty-state/empty-state';
import { Logo } from '@/components/molecules/logo/logo';
import { Notice } from '@/components/molecules/notice/notice';
import { Navbar } from '@/components/organisms/navbar/navbar';
import { PageHeader } from '@/components/organisms/page-header/page-header';
import { Sidebar } from '@/components/organisms/sidebar/sidebar';
import { AppShell } from '@/components/templates/app-shell/app-shell';
import { ModulePage } from '@/components/templates/module-page/module-page';

const meta = {
  title: 'Templates/AppShell',
  component: AppShell,
  parameters: { layout: 'fullscreen' },
  args: { children: null },
} satisfies Meta<typeof AppShell>;
export default meta;
type Story = StoryObj<typeof meta>;

const brand = <Logo brand="lumina-w" product="OS" src={luminaWIcon} href="#" />;
const language = { code: 'ES', language: 'Español', lang: 'es', href: '#es' };
const theme = { value: 'light' as const, label: 'Cambiar tema', onChange: () => {} };

const groups = [
  {
    label: 'Comercial',
    items: [
      { href: '#prospects', label: 'Prospectos', icon: 'users' as const, current: true },
      { href: '#crm', label: 'CRM', icon: 'stack' as const },
    ],
  },
  { label: 'Dinero', items: [{ href: '#money', label: 'Movimientos', icon: 'coin' as const }] },
];

const page = (
  <ModulePage
    header={
      <PageHeader
        title="Prospectos"
        description="A quién contactar y cuándo."
        actions={<Button icon="plus">Crear prospecto</Button>}
      />
    }
  >
    <EmptyState title="Aún no hay prospectos" description="Crea el primero o impórtalos." />
  </ModulePage>
);

/** Every region on: sidebar (from the large breakpoint), header, notices, breadcrumbs and the page. */
export const Default: Story = {
  render: () => (
    <div data-surface="light">
      <AppShell
        sidebar={
          <Sidebar
            label="Módulos"
            collapseLabel="Contraer menú"
            expandLabel="Expandir menú"
            brand={brand}
            home={{ href: '#home', label: 'Inicio', icon: 'house' }}
            groups={groups}
          />
        }
        header={
          <Navbar
            brand={brand}
            label="Navegación"
            openLabel="Abrir menú"
            closeLabel="Cerrar menú"
            links={[
              { href: '#prospects', label: 'Prospectos', current: true },
              { href: '#money', label: 'Dinero' },
            ]}
            language={language}
            theme={theme}
          />
        }
        notices={<Notice tone="info">Hay cambios esperando conexión.</Notice>}
        breadcrumbs={
          <Breadcrumbs
            label="Ruta"
            items={[{ label: 'Inicio', href: '#' }, { label: 'Prospectos' }]}
          />
        }
      >
        {page}
      </AppShell>
    </div>
  ),
};

/** Only a header and the page: the product chooses which regions it shows. */
export const Minimal: Story = {
  render: () => (
    <div data-surface="dark">
      <AppShell
        header={
          <Navbar
            brand={brand}
            label="Navegación"
            openLabel="Abrir menú"
            closeLabel="Cerrar menú"
            links={[]}
            language={language}
            theme={theme}
          />
        }
      >
        {page}
      </AppShell>
    </div>
  ),
};
