import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  AppShell,
  ArticlePage,
  DashboardPage,
  LegalPage,
  ListDetailPage,
  ListingPage,
  ModulePage,
  PageHeader,
  ProfilePage,
  SectionCard,
  StatGrid,
} from '@/.';

describe('PageHeader', () => {
  it('renders only the parts it is given', () => {
    const { container } = render(<PageHeader title="Clientes" />);
    expect(screen.getByRole('heading', { level: 1, name: 'Clientes' })).toBeInTheDocument();
    expect(container.querySelector('.w-page-header__actions')).toBeNull();
    expect(container.querySelector('.w-page-header__stats')).toBeNull();
  });

  it('places media, meta, actions and stats', () => {
    const { container } = render(
      <PageHeader
        size="hero"
        title="Ana"
        eyebrow="Autora"
        description="Backend"
        media={<span>avatar</span>}
        meta={<span>meta</span>}
        actions={<button type="button">Seguir</button>}
        stats={<span>stats</span>}
      />,
    );
    expect(container.querySelector('.w-page-header--hero')).not.toBeNull();
    for (const part of ['media', 'meta', 'actions', 'stats']) {
      expect(container.querySelector(`.w-page-header__${part}`)).not.toBeNull();
    }
  });
});

describe('StatGrid and SectionCard', () => {
  it('frames each figure in a card unless told not to', () => {
    const items = [
      { value: '3', label: 'Prospectos' },
      { value: '1', label: 'Lanzamientos', id: 'launches' },
    ];
    const { container, rerender } = render(<StatGrid items={items} label="Este mes" />);
    expect(screen.getByRole('group', { name: 'Este mes' })).toBeInTheDocument();
    expect(container.querySelectorAll('.w-card')).toHaveLength(2);
    rerender(<StatGrid items={items} framed={false} />);
    expect(container.querySelectorAll('.w-card')).toHaveLength(0);
    expect(screen.queryByRole('group')).toBeNull();
  });

  it('titles a section and shows its optional parts', () => {
    const { container } = render(
      <SectionCard
        title="Hoy"
        badge={<span>2</span>}
        description="Pendientes"
        actions={<span>a</span>}
      >
        cuerpo
      </SectionCard>,
    );
    expect(screen.getByRole('heading', { level: 2, name: 'Hoy' })).toBeInTheDocument();
    expect(container.querySelector('.w-section-card__actions')).not.toBeNull();
    expect(screen.getByText('Pendientes')).toBeInTheDocument();
  });
});

describe('Templates', () => {
  it('AppShell renders only the regions it is given', () => {
    const { container, rerender } = render(<AppShell>page</AppShell>);
    expect(screen.getByRole('main')).toHaveTextContent('page');
    expect(container.querySelector('.w-app-shell__sidebar')).toBeNull();
    rerender(
      <AppShell sidebar="s" header="h" notices="n" breadcrumbs="b" footer="f">
        page
      </AppShell>,
    );
    for (const part of ['sidebar', 'header', 'notices', 'breadcrumbs', 'footer']) {
      expect(container.querySelector(`.w-app-shell__${part}`)).not.toBeNull();
    }
  });

  it('ModulePage and DashboardPage keep the order the product gives', () => {
    const { container } = render(
      <>
        <ModulePage header="h" notices="n" footer="f">
          body
        </ModulePage>
        <DashboardPage stats="s" columns={1}>
          <p>first</p>
          <p>second</p>
        </DashboardPage>
      </>,
    );
    expect(container.querySelector('.w-page__notices')).not.toBeNull();
    expect(container.querySelector('.w-dashboard-page__panels--1')?.textContent).toBe(
      'firstsecond',
    );
  });

  it('ListDetailPage splits only with a detail', () => {
    const { container, rerender } = render(<ListDetailPage>list</ListDetailPage>);
    expect(container.querySelector('.w-list-detail-page--split')).toBeNull();
    rerender(
      <ListDetailPage toolbar="t" pagination="p" detail="d" detailLabel="Seleccionado">
        list
      </ListDetailPage>,
    );
    expect(container.querySelector('.w-list-detail-page--split')).not.toBeNull();
    expect(screen.getByRole('complementary', { name: 'Seleccionado' })).toHaveTextContent('d');
  });

  it('ArticlePage adds rails only when given', () => {
    const { container, rerender } = render(<ArticlePage header="h">body</ArticlePage>);
    expect(container.querySelector('.w-article-page--toc')).toBeNull();
    rerender(
      <ArticlePage progress="p" header="h" cover="c" toc="t" aside="a" after="x">
        body
      </ArticlePage>,
    );
    expect(container.querySelector('.w-article-page--toc.w-article-page--aside')).not.toBeNull();
    expect(container.querySelector('.w-article-page__after')).toHaveTextContent('x');
  });

  it('ListingPage, ProfilePage and LegalPage render their optional regions', () => {
    const { container } = render(
      <>
        <ListingPage header="h" featured="f" toolbar="t" stickyToolbar pagination="p" after="a">
          items
        </ListingPage>
        <ProfilePage header="h" aside="a">
          content
        </ProfilePage>
        <LegalPage header="h" footer="f">
          text
        </LegalPage>
      </>,
    );
    expect(container.querySelector('.w-listing-page__toolbar--sticky')).not.toBeNull();
    expect(container.querySelector('.w-profile-page--aside')).not.toBeNull();
    expect(container.querySelector('.w-legal-page__footer')).toHaveTextContent('f');
  });
});
