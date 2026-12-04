import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import {
  Bento,
  Byline,
  Card,
  ProductCard,
  ArticleCard,
  ProjectCard,
  ChipList,
  CookieConsent,
  EmptyState,
  FileUpload,
  FilterBar,
  FloatingActions,
  Footer,
  Marquee,
  PageIntro,
  Pagination,
  ProjectBrief,
  Row,
  SectionHeader,
  Sidebar,
  SocialLinks,
} from '@/.';

describe('section pieces', () => {
  it.each(['Products', 'Productos'])(
    'keeps the sidebar link named %s when collapsed',
    async (label) => {
      const user = userEvent.setup();
      render(
        <Sidebar
          label="Sidebar"
          groups={[
            {
              label: 'Catalog',
              items: [{ href: '/products', label, icon: 'stack', current: true }],
            },
          ]}
          collapseLabel="Collapse sidebar"
          expandLabel="Expand sidebar"
        />,
      );

      expect(screen.getByRole('link', { name: label })).toHaveAttribute('aria-current', 'page');
      await user.click(screen.getByRole('button', { name: 'Collapse sidebar' }));
      expect(screen.getByRole('link', { name: label })).toHaveAttribute('href', '/products');
      expect(screen.getByRole('link', { name: label })).toHaveAttribute('aria-current', 'page');
      await user.click(screen.getByRole('button', { name: 'Expand sidebar' }));
      expect(screen.getByRole('link', { name: label })).toBeInTheDocument();
    },
  );

  it('shows a planned sidebar item as a disabled link with its badge and reason', async () => {
    const user = userEvent.setup();
    render(
      <Sidebar
        label="Sidebar"
        groups={[
          {
            label: 'Business',
            items: [
              { href: '/crm', label: 'CRM', icon: 'users' },
              {
                href: '/marketing',
                label: 'Marketing',
                icon: 'rss',
                badge: 'Planned',
                disabled: true,
                disabledReason: 'Arrives in Phase 5',
              },
            ],
          },
        ]}
        collapseLabel="Collapse sidebar"
        expandLabel="Expand sidebar"
      />,
    );

    const planned = screen.getByRole('link', { name: /Marketing/ });
    expect(planned).toHaveAttribute('aria-disabled', 'true');
    expect(planned).not.toHaveAttribute('href');
    expect(planned).toHaveTextContent('Planned');
    expect(planned).toHaveAccessibleDescription('Arrives in Phase 5');
    expect(screen.getByRole('link', { name: 'CRM' })).toHaveAttribute('href', '/crm');
    await user.click(screen.getByRole('button', { name: 'Collapse sidebar' }));
    const collapsed = screen.getByRole('link', { name: 'Marketing, Planned' });
    expect(collapsed).toHaveAttribute('aria-disabled', 'true');
    expect(collapsed).toHaveAccessibleDescription('Marketing: Arrives in Phase 5');
    expect(collapsed.closest('li')!.querySelectorAll('.w-tooltip')).toHaveLength(1);
    expect(
      [...document.querySelectorAll('.w-tooltip__bubble')].filter((bubble) =>
        bubble.textContent?.includes('Arrives in Phase 5'),
      ),
    ).toHaveLength(1);
  });

  it('shows item icons beside the text and collapsed tooltips on the right', async () => {
    const user = userEvent.setup();
    render(
      <Sidebar
        label="Sidebar"
        groups={[
          { label: 'Catalog', items: [{ href: '/products', label: 'Products', icon: 'stack' }] },
        ]}
        collapseLabel="Collapse sidebar"
        expandLabel="Expand sidebar"
      />,
    );

    const link = screen.getByRole('link', { name: 'Products' });
    expect(link.querySelector('.w-nav-link__label svg')).not.toBeNull();
    await user.click(screen.getByRole('button', { name: 'Collapse sidebar' }));
    const bubble = document.body.querySelector(':scope > .w-tooltip__bubble--right');
    expect(bubble).toHaveTextContent('Products');
    expect(bubble).toHaveClass('w-tooltip__bubble--portal');
  });

  it('opens the first group by default and keeps only one group open', async () => {
    const user = userEvent.setup();
    render(
      <Sidebar
        label="Sidebar"
        groups={[
          { label: 'Direction', items: [{ href: '/', label: 'Home', icon: 'squares-four' }] },
          { label: 'Business', items: [{ href: '/crm', label: 'CRM', icon: 'users' }] },
          { label: 'Empty', items: [] },
        ]}
        collapseLabel="Collapse sidebar"
        expandLabel="Expand sidebar"
      />,
    );

    const direction = screen.getByRole('button', { name: 'Direction' });
    const business = screen.getByRole('button', { name: 'Business' });
    expect(direction).toHaveAttribute('aria-expanded', 'true');
    expect(business).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('button', { name: 'Empty' })).toBeNull();

    await user.click(business);
    expect(business).toHaveAttribute('aria-expanded', 'true');
    expect(direction).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByRole('link', { name: 'CRM' })).toHaveAttribute('href', '/crm');

    await user.click(screen.getByRole('button', { name: 'Collapse sidebar' }));
    expect(screen.queryByRole('button', { name: 'Direction' })).toBeNull();
    expect(screen.getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/');
    expect(screen.getByRole('link', { name: 'CRM' })).toHaveAttribute('href', '/crm');
  });

  it('shows the ungrouped home item above the groups in both modes', async () => {
    const user = userEvent.setup();
    render(
      <Sidebar
        label="Sidebar"
        home={{ href: '/', label: 'Home', icon: 'house', current: true }}
        groups={[{ label: 'Team', items: [{ href: '/members', label: 'Members', icon: 'users' }] }]}
        collapseLabel="Collapse sidebar"
        expandLabel="Expand sidebar"
      />,
    );

    const links = screen.getAllByRole('link');
    expect(links[0]).toHaveAccessibleName('Home');
    expect(links[0]).toHaveAttribute('aria-current', 'page');
    expect(screen.queryByRole('button', { name: 'Home' })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Collapse sidebar' }));
    expect(screen.getByRole('link', { name: 'Home' })).toHaveAttribute('aria-current', 'page');
  });

  it('renders footer navigation with accessible links', () => {
    render(
      <Footer
        brand={<a href="/">Lúmina W</a>}
        groups={[{ title: 'Company', links: [{ href: '/about', label: 'About', current: true }] }]}
        bottom="Copyright"
      />,
    );
    expect(screen.getByRole('contentinfo')).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Company' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'About' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByText('Copyright')).toBeInTheDocument();
  });

  it.each([false, true])('renders article metadata items and icons (featured: %s)', (featured) => {
    const { container } = render(
      <ArticleCard
        image={{ src: '/article.png', alt: 'Article cover' }}
        category={{ label: 'News', href: '/news' }}
        title="Article"
        href="/article"
        description="Excerpt"
        author={{ name: 'Author' }}
        meta={[
          { id: 'date', children: 'December 3, 2026' },
          { id: 'time', children: '6 min read', icon: 'clock' },
        ]}
        featured={featured}
        saved={false}
        saveLabel="Save article"
        onSave={() => {}}
      />,
    );
    const metadata = container.querySelector('.w-meta');
    expect(metadata?.querySelectorAll('.w-meta__item')).toHaveLength(2);
    expect(metadata?.querySelector('.w-icon')).toBeInTheDocument();
    expect(metadata?.textContent).toContain('6 min read');
  });
  it('renders the product, article and project card content and independent save control', async () => {
    const save = vi.fn();
    render(
      <>
        <ProductCard
          image={{ src: '/product.png', alt: 'Product cover' }}
          status="live"
          statusLabel="Live"
          title="Product"
          tagline="Tagline"
          description="Description"
          featuresLabel="Features"
          features={['Feature']}
          chips={[{ value: 'web', label: 'Web' }]}
          action={{ href: '/product', label: 'Explore' }}
          note="Product note"
        />
        <ArticleCard
          image={{ src: '/article.png', alt: 'Article cover' }}
          category={{ label: 'News', href: '/news' }}
          title="Article"
          href="/article"
          description="Excerpt"
          author={{ name: 'Author' }}
          saved={false}
          saveLabel="Save article"
          onSave={save}
          layout="horizontal"
        />
        <ProjectCard
          index={1}
          status="Live"
          title="Project"
          href="/project"
          linkLabel="Read case"
          brief={[{ id: 'challenge', label: 'Challenge', content: 'Example' }]}
          stack="Stack"
          featured
          featuredLabel="Featured"
        />
      </>,
    );
    expect(screen.getByText('Feature')).toBeInTheDocument();
    expect(screen.getByText('Product note')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Explore' })).toHaveAttribute('href', '/product');
    await userEvent.click(screen.getByRole('button', { name: 'Save article' }));
    expect(save).toHaveBeenCalledOnce();
    expect(screen.getByRole('link', { name: 'Read case' })).toHaveAttribute('href', '/project');
    expect(screen.getByText('Featured')).toBeInTheDocument();
  });
  it('renders media and independent links in edge and inset cards', () => {
    const { rerender } = render(
      <Card media={<img src="/cover.png" alt="Cover" />}>
        <a href="/article">Article</a>
      </Card>,
    );
    expect(screen.getByRole('img', { name: 'Cover' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Article' })).toHaveAttribute('href', '/article');
    expect(screen.getByRole('article')).toHaveClass('w-card--media-edge');
    rerender(
      <Card media={<img src="/cover.png" alt="Cover" />} mediaPlacement="inset">
        Product
      </Card>,
    );
    expect(screen.getByRole('article')).toHaveClass('w-card--media-inset');
  });
  it('preserves content semantics and independent actions', () => {
    render(
      <>
        <Bento as="ul">
          <li>
            <Card>
              <Byline name="Ana Torres" href="/author" meta="6 min read" />
            </Card>
          </li>
        </Bento>
        <Row label="Status" actions={<button type="button">Edit</button>}>
          Published
        </Row>
        <EmptyState title="No results" description="Try again" />
        <ProjectBrief items={[{ id: 'problem', label: 'Problem', content: 'Slow setup' }]} />
        <FloatingActions label="Shortcuts">
          <button type="button">Help</button>
          <button type="button">Contact</button>
        </FloatingActions>
      </>,
    );
    expect(screen.getByRole('link', { name: 'Ana Torres' })).toHaveAttribute('href', '/author');
    expect(screen.getByRole('button', { name: 'Edit' })).toBeEnabled();
    expect(screen.getByRole('heading', { name: 'No results' })).toBeInTheDocument();
    expect(screen.getByText('Slow setup').tagName).toBe('DD');
    expect(screen.getByRole('group', { name: 'Shortcuts' })).toBeInTheDocument();
    expect(
      screen.getByRole('group', { name: 'Shortcuts' }).querySelectorAll('button'),
    ).toHaveLength(2);
  });
  it('uses the requested heading levels and labels', () => {
    render(
      <>
        <PageIntro eyebrow="About" title="Hello" />
        <SectionHeader index={1} label="Work" level={3} title="Projects" />
      </>,
    );
    expect(screen.getByRole('heading', { level: 1, name: 'Hello' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 3, name: 'Projects' })).toBeInTheDocument();
    expect(screen.getByText('01')).toBeInTheDocument();
  });
  it('exposes social links in a labelled landmark', () => {
    render(
      <SocialLinks
        label="Profiles"
        links={[{ href: 'https://github.com', label: 'GitHub', icon: 'logo-github' }]}
      />,
    );
    expect(screen.getByRole('navigation', { name: 'Profiles' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'GitHub' })).toHaveAttribute(
      'href',
      'https://github.com',
    );
  });
  it('displays static chips and toggles independent filters', async () => {
    const onChange = vi.fn();
    const items = [
      { value: 'a', label: 'A' },
      { value: 'b', label: 'B' },
    ];
    const { rerender } = render(
      <>
        <ChipList items={items} label="Topics" />
        <FilterBar items={items} label="Filters" onChange={onChange} selected={['a']} />
      </>,
    );
    expect(screen.getByRole('list', { name: 'Topics' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'B' }));
    expect(onChange).toHaveBeenCalledWith(['a', 'b']);
    rerender(<FilterBar items={items} label="Filters" onChange={onChange} selected={['a', 'b']} />);
    await userEvent.click(screen.getByRole('button', { name: 'A' }));
    expect(onChange).toHaveBeenLastCalledWith(['b']);
  });
});

describe('interactive molecules', () => {
  it('keeps navigation visible and blocks out of range actions', async () => {
    const change = vi.fn();
    const { rerender } = render(
      <Pagination
        label="Pages"
        page={1}
        pages={10}
        onPageChange={change}
        previousLabel="Previous"
        nextLabel="Next"
        previousDisabledReason="First page"
        nextDisabledReason="Last page"
        pageLabel={(n) => `Page ${n}`}
      />,
    );
    expect(screen.getByRole('button', { name: 'Previous' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    expect(screen.getByRole('button', { name: 'Previous' })).toHaveAccessibleDescription(
      'First page',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Previous' }));
    expect(change).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Page 1' })).toHaveAttribute('aria-current', 'page');
    await userEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(change).toHaveBeenCalledWith(2);
    rerender(
      <Pagination
        label="Pages"
        page={10}
        pages={10}
        onPageChange={change}
        previousLabel="Previous"
        nextLabel="Next"
        previousDisabledReason="First page"
        nextDisabledReason="Last page"
        pageLabel={(n) => `Page ${n}`}
      />,
    );
    expect(screen.getByRole('button', { name: 'Next' })).toHaveAccessibleDescription('Last page');
    await userEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(change).toHaveBeenCalledTimes(1);
  });
  it('passes selected files to the caller', async () => {
    const onFiles = vi.fn();
    const file = new File(['image'], 'photo.png', { type: 'image/png' });
    render(
      <FileUpload label="Choose image" accept="image/png" onFiles={onFiles} hint="PNG only" />,
    );
    expect(screen.getByRole('button', { name: 'Choose image' })).toHaveClass('w-button--tertiary');
    await userEvent.upload(screen.getByLabelText('Choose image'), file);
    expect(onFiles).toHaveBeenCalledWith([file]);
    expect(screen.getByLabelText('Choose image')).toHaveAccessibleDescription('PNG only');
  });
  it('sends distinct consent choices to the caller', async () => {
    const accept = vi.fn();
    const reject = vi.fn();
    const preferences = vi.fn();
    render(
      <CookieConsent
        label="Cookies"
        acceptLabel="Accept"
        rejectLabel="Reject"
        preferencesLabel="Cookie preferences"
        onPreferences={preferences}
        onAccept={accept}
        onReject={reject}
      >
        Choose cookies.
      </CookieConsent>,
    );
    const buttons = screen.getByRole('region', { name: 'Cookies' }).querySelectorAll('button');
    expect(Array.from(buttons, (button) => button.textContent)).toEqual([
      'Cookie preferences',
      'Reject',
      'Accept',
    ]);
    await userEvent.click(screen.getByRole('button', { name: 'Cookie preferences' }));
    expect(preferences).toHaveBeenCalledOnce();
    await userEvent.click(screen.getByRole('button', { name: 'Reject' }));
    expect(reject).toHaveBeenCalledOnce();
    expect(accept).not.toHaveBeenCalled();
  });
  it('exposes marquee items once and lets users pause the motion', async () => {
    const { container } = render(<Marquee items={['Design', 'Code']} label="Topics" />);
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    await userEvent.click(screen.getByRole('button', { name: 'Pause' }));
    expect(container.querySelector('.w-marquee__track')).toHaveAttribute('data-paused');
    await userEvent.click(screen.getByRole('button', { name: 'Play' }));
    expect(container.querySelector('.w-marquee__track')).not.toHaveAttribute('data-paused');
  });
});
