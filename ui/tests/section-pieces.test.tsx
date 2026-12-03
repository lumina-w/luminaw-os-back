import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import {
  Bento,
  Byline,
  Card,
  ChipList,
  CookieConsent,
  EmptyState,
  FileUpload,
  FilterBar,
  FloatingActions,
  Marquee,
  PageIntro,
  Pagination,
  ProjectActions,
  ProjectBrief,
  Row,
  SectionHeader,
  SocialLinks,
} from '../src';

describe('section pieces', () => {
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
        <ProjectActions actions={[{ href: '/project', label: 'Read case' }]} />
        <FloatingActions label="Shortcuts">
          <button type="button">Help</button>
        </FloatingActions>
      </>,
    );
    expect(screen.getByRole('link', { name: 'Ana Torres' })).toHaveAttribute('href', '/author');
    expect(screen.getByRole('button', { name: 'Edit' })).toBeEnabled();
    expect(screen.getByRole('heading', { name: 'No results' })).toBeInTheDocument();
    expect(screen.getByText('Slow setup').tagName).toBe('DD');
    expect(screen.getByRole('link', { name: 'Read case' })).toHaveAttribute('href', '/project');
    expect(screen.getByRole('group', { name: 'Shortcuts' })).toBeInTheDocument();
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
  it('navigates pages without showing out of range actions', async () => {
    const change = vi.fn();
    render(
      <Pagination
        label="Pages"
        page={1}
        pages={10}
        onPageChange={change}
        previousLabel="Previous"
        nextLabel="Next"
        pageLabel={(n) => `Page ${n}`}
      />,
    );
    expect(screen.queryByRole('button', { name: 'Previous' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Page 1' })).toHaveAttribute('aria-current', 'page');
    await userEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(change).toHaveBeenCalledWith(2);
  });
  it('passes selected files to the caller', async () => {
    const onFiles = vi.fn();
    const file = new File(['image'], 'photo.png', { type: 'image/png' });
    render(
      <FileUpload label="Choose image" accept="image/png" onFiles={onFiles} hint="PNG only" />,
    );
    await userEvent.upload(screen.getByLabelText('Choose image'), file);
    expect(onFiles).toHaveBeenCalledWith([file]);
    expect(screen.getByLabelText('Choose image')).toHaveAccessibleDescription('PNG only');
  });
  it('sends distinct consent choices to the caller', async () => {
    const accept = vi.fn();
    const reject = vi.fn();
    render(
      <CookieConsent
        label="Cookies"
        acceptLabel="Accept"
        rejectLabel="Reject"
        onAccept={accept}
        onReject={reject}
      >
        Choose cookies.
      </CookieConsent>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Reject' }));
    expect(reject).toHaveBeenCalledOnce();
    expect(accept).not.toHaveBeenCalled();
  });
  it('allows pausing and resuming the marquee', async () => {
    render(
      <Marquee items={['Design', 'Code']} label="Topics" pauseLabel="Pause" playLabel="Play" />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Pause' }));
    expect(screen.getByRole('button', { name: 'Play' })).toBeInTheDocument();
  });
});
