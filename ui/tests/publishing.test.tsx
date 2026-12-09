import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import {
  ArticleHeader,
  AuthorCard,
  Comments,
  ContactBand,
  FeaturedPost,
  Invitation,
  MarkdownEditor,
  Newsletter,
  Prose,
  ReadingProgress,
  RelatedPosts,
  ShareActions,
  TableOfContents,
  applyMarkdown,
  shareHref,
} from '@/.';

const commentLabels = {
  reply: 'Reply',
  replyField: 'Your reply',
  field: 'Your comment',
  send: 'Send',
  emptyReason: 'Write first',
  cancel: 'Cancel',
};

describe('ArticleHeader and FeaturedPost', () => {
  it('renders the title as the page heading with its facts', () => {
    render(
      <ArticleHeader
        title="Rate limits"
        category={{ label: 'Security', href: '#s' }}
        description="Standfirst"
        author={{ name: 'Ana' }}
        meta={[{ id: 'd', children: 'Today' }]}
        actions={<button type="button">Save</button>}
      />,
    );
    expect(screen.getByRole('heading', { level: 1, name: 'Rate limits' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Security' })).toHaveAttribute('href', '#s');
    expect(screen.getByText('Today')).toBeInTheDocument();
  });

  it('links the featured title', () => {
    render(
      <FeaturedPost
        title="Lead"
        href="/lead"
        readLabel="Read"
        image={{ src: '/a.png', alt: 'Cover' }}
        eyebrow="Featured"
      />,
    );
    expect(screen.getByRole('link', { name: 'Lead' })).toHaveAttribute('href', '/lead');
    expect(screen.getByAltText('Cover')).toBeInTheDocument();
  });
});

describe('TableOfContents and ReadingProgress', () => {
  it('marks the active section', () => {
    render(
      <TableOfContents
        label="Contents"
        activeId="b"
        items={[
          { id: 'a', label: 'A' },
          { id: 'b', label: 'B', level: 3 },
        ]}
      />,
    );
    expect(screen.getByRole('navigation', { name: 'Contents' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'B' })).toHaveAttribute('aria-current', 'location');
    expect(screen.getByRole('link', { name: 'A' })).not.toHaveAttribute('aria-current');
  });

  it('follows the scroll when uncontrolled', () => {
    const observe = vi.fn();
    let callback: IntersectionObserverCallback = () => undefined;
    class Observer {
      constructor(cb: IntersectionObserverCallback) {
        callback = cb;
      }
      observe = observe;
      disconnect = vi.fn();
    }
    vi.stubGlobal('IntersectionObserver', Observer);
    render(
      <>
        <h2 id="one">One</h2>
        <h2 id="two">Two</h2>
        <TableOfContents
          label="Contents"
          items={[
            { id: 'one', label: 'One' },
            { id: 'two', label: 'Two' },
          ]}
        />
      </>,
    );
    expect(observe).toHaveBeenCalledTimes(2);
    act(() => {
      callback(
        [
          {
            isIntersecting: true,
            target: document.getElementById('two')!,
            boundingClientRect: { top: 10 } as DOMRectReadOnly,
          } as unknown as IntersectionObserverEntry,
        ],
        {} as IntersectionObserver,
      );
    });
    expect(screen.getByRole('link', { name: 'Two' })).toHaveAttribute('aria-current', 'location');
    vi.unstubAllGlobals();
  });

  it('renders a labelled progress bar', () => {
    render(<ReadingProgress label="Reading" />);
    expect(screen.getByRole('progressbar', { name: 'Reading' })).toBeInTheDocument();
  });
});

describe('AuthorCard, ShareActions and RelatedPosts', () => {
  it('shows the author with links', () => {
    render(
      <AuthorCard
        name="Ana"
        headline="Backend"
        bio="Bio"
        href="/ana"
        linksLabel="Ana online"
        links={[{ href: 'https://github.com', label: 'GitHub', icon: 'logo-github' }]}
      />,
    );
    expect(screen.getByRole('link', { name: 'Ana' })).toHaveAttribute('href', '/ana');
    expect(screen.getByRole('link', { name: 'GitHub' })).toBeInTheDocument();
  });

  it('builds share links and copies the url', async () => {
    expect(shareHref('linkedin', 'https://a.co/x', 'T')).toContain(
      encodeURIComponent('https://a.co/x'),
    );
    expect(shareHref('email', 'https://a.co', 'Hi there')).toBe(
      'mailto:?subject=Hi%20there&body=https%3A%2F%2Fa.co',
    );
    expect(shareHref('x', 'u', 't')).toContain('x.com/intent/post');
    expect(shareHref('facebook', 'u', 't')).toContain('facebook.com');
    expect(shareHref('whatsapp', 'u', 't')).toContain('wa.me');
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });
    render(
      <ShareActions
        url="https://a.co"
        title="T"
        label="Share"
        targets={[{ network: 'x', label: 'Share on X' }]}
        copyLabel="Copy link"
        copiedLabel="Link copied"
      />,
    );
    expect(screen.getByRole('link', { name: 'Share on X' })).toHaveAttribute('target', '_blank');
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Copy link' }));
    });
    expect(writeText).toHaveBeenCalledWith('https://a.co');
    expect(screen.getByRole('button', { name: 'Link copied' })).toBeInTheDocument();
  });

  it('lists related posts and hides when empty', () => {
    const { container, rerender } = render(
      <RelatedPosts title="More" items={[{ id: '1', title: 'Next', href: '/n' }]} />,
    );
    expect(screen.getByRole('link', { name: 'Next' })).toBeInTheDocument();
    rerender(<RelatedPosts title="More" items={[]} />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe('Comments', () => {
  it('posts, replies and nests threads', () => {
    const onSubmit = vi.fn();
    const onReply = vi.fn();
    const { container } = render(
      <Comments
        title="Comments"
        labels={commentLabels}
        onSubmit={onSubmit}
        onReply={onReply}
        maxDepth={1}
        items={[
          {
            id: 'a',
            author: { name: 'Carlos', href: '/c' },
            time: 'now',
            body: 'Question',
            replies: [{ id: 'b', author: { name: 'Ana' }, time: 'now', body: 'Answer' }],
          },
        ]}
      />,
    );
    expect(container.querySelector('.w-comments__replies--flat')).not.toBeNull();
    fireEvent.change(screen.getByRole('textbox', { name: 'Your comment' }), {
      target: { value: 'Hi' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));
    expect(onSubmit).toHaveBeenCalledWith('Hi');
    fireEvent.click(screen.getAllByRole('button', { name: 'Reply' })[0]!);
    fireEvent.change(screen.getByRole('textbox', { name: 'Your reply' }), {
      target: { value: 'Thanks' },
    });
    fireEvent.click(screen.getAllByRole('button', { name: 'Send' })[1]!);
    expect(onReply).toHaveBeenCalledWith('a', 'Thanks');
    expect(screen.queryByRole('textbox', { name: 'Your reply' })).toBeNull();
  });

  it('shows the signed-out prompt and the empty state', () => {
    render(
      <Comments
        title="Comments"
        labels={commentLabels}
        items={[]}
        signedOut={<p>Sign in</p>}
        empty={<p>None yet</p>}
      />,
    );
    expect(screen.getByText('Sign in')).toBeInTheDocument();
    expect(screen.getByText('None yet')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Reply' })).toBeNull();
  });
});

describe('Prose and MarkdownEditor', () => {
  it('wraps rich content', () => {
    const { container } = render(
      <Prose size="compact">
        <p>Text</p>
      </Prose>,
    );
    expect(container.querySelector('.w-prose--compact')).not.toBeNull();
  });

  it('applies markdown actions to the selection', () => {
    expect(applyMarkdown('a word', 2, 6, 'bold')).toEqual({ text: 'a **word**', start: 4, end: 8 });
    expect(applyMarkdown('one\ntwo', 0, 7, 'numbers').text).toBe('1. one\n2. two');
    expect(applyMarkdown('one\ntwo', 4, 7, 'bullets').text).toBe('one\n- two');
    expect(applyMarkdown('x', 0, 1, 'heading').text).toBe('## x');
    expect(applyMarkdown('a\nb', 0, 3, 'code').text).toBe('```\na\nb\n```');
    expect(applyMarkdown('site', 0, 4, 'link').text).toBe('[site](https://)');
  });

  it('formats from the toolbar and previews', () => {
    const onValueChange = vi.fn();
    const labels = {
      field: 'Body',
      toolbar: 'Formatting',
      tabs: 'Editor',
      write: 'Write',
      preview: 'Preview',
      actions: {
        heading: 'Heading',
        subheading: 'Subheading',
        bold: 'Bold',
        italic: 'Italic',
        link: 'Link',
        bullets: 'Bullets',
        numbers: 'Numbers',
        quote: 'Quote',
        code: 'Code',
      },
    };
    render(
      <MarkdownEditor
        value="hi"
        onValueChange={onValueChange}
        labels={labels}
        renderPreview={(value) => <p>Preview of {value}</p>}
      />,
    );
    const field = screen.getByRole('textbox', { name: 'Body' }) as HTMLTextAreaElement;
    field.setSelectionRange(0, 2);
    fireEvent.click(screen.getByRole('button', { name: 'Italic' }));
    expect(onValueChange).toHaveBeenCalledWith('_hi_');
    fireEvent.change(field, { target: { value: 'new' } });
    expect(onValueChange).toHaveBeenLastCalledWith('new');
    expect(screen.getByRole('toolbar', { name: 'Formatting' })).toBeInTheDocument();
  });
});

describe('Newsletter, ContactBand and Invitation', () => {
  const labels = {
    title: 'News',
    email: 'Email',
    placeholder: 'you@co',
    submit: 'Subscribe',
    pending: 'Subscribing',
    success: 'Check your inbox',
    invalidEmail: 'Invalid email',
  };

  it('validates the email before subscribing', () => {
    const onSubmit = vi.fn();
    render(<Newsletter labels={labels} onSubmit={onSubmit} />);
    fireEvent.click(screen.getByRole('button', { name: 'Subscribe' }));
    expect(screen.getByText('Invalid email')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
    fireEvent.change(screen.getByRole('textbox', { name: /Email/ }), {
      target: { value: ' ana@luminaw.co ' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Subscribe' }));
    expect(onSubmit).toHaveBeenCalledWith('ana@luminaw.co');
  });

  it('shows the outcome', () => {
    const { rerender } = render(
      <Newsletter labels={labels} onSubmit={() => undefined} status="success" />,
    );
    expect(screen.getByText('Check your inbox')).toBeInTheDocument();
    rerender(
      <Newsletter labels={labels} onSubmit={() => undefined} status="error" error="Failed" />,
    );
    expect(screen.getByText('Failed')).toBeInTheDocument();
  });

  it('renders the contact band on the inverse surface', () => {
    const { container } = render(
      <ContactBand title="Talk" tone="inverse" actions={<a href="#c">Call</a>} details="mail" />,
    );
    expect(container.querySelector('[data-surface="dark"]')).not.toBeNull();
    expect(screen.getByRole('heading', { name: 'Talk' })).toBeInTheDocument();
  });

  it('shows the invitation or why it cannot be used', () => {
    const { rerender } = render(
      <Invitation
        status="valid"
        title="Ana invited you"
        inviter={{ name: 'Ana' }}
        facts={[{ id: 'r', label: 'Role', value: 'Sales' }]}
      >
        <form aria-label="Accept" />
      </Invitation>,
    );
    expect(screen.getByRole('heading', { level: 1, name: 'Ana invited you' })).toBeInTheDocument();
    expect(screen.getByText('Sales')).toBeInTheDocument();
    rerender(
      <Invitation status="expired" title="Invite" unavailable={{ title: 'Expired' }}>
        <form aria-label="Accept" />
      </Invitation>,
    );
    expect(screen.getByRole('heading', { name: 'Expired' })).toBeInTheDocument();
    expect(screen.queryByRole('form', { name: 'Accept' })).toBeNull();
  });
});
