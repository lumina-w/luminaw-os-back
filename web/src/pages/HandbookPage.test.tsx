import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LanguageProvider } from '@/contexts/LanguageContext';
import { ThemeProvider } from '@/contexts/ThemeContext';
import type { HandbookArticle, HandbookSection } from '@/types/api';
import { HandbookPage } from '@/pages/HandbookPage';

const role = vi.hoisted(() => ({ value: 'read_only' }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ auth: { user: { role: role.value } } }),
}));

const article: HandbookArticle = {
  id: 4,
  section: 1,
  slug: 'what-it-is',
  title_en: 'What the OS is',
  title_es: 'Qué es el OS',
  summary_en: '',
  summary_es: '',
  body_en: 'One place for the company.\n\nPeople and agents work here.',
  body_es: 'Un solo lugar.\n\nPersonas y agentes.',
  module: 'crm',
  position: 0,
  updated_at: '2026-12-04T10:00:00Z',
};
const sections: HandbookSection[] = [
  {
    id: 1,
    slug: 'the-os',
    title_en: 'The OS',
    title_es: 'El OS',
    position: 0,
    articles: [article],
  },
];

type Call = { url: string; method: string; body?: string };

function renderHandbook(path: string, contents: HandbookSection[] = sections) {
  const calls: Call[] = [];
  const respond = (status: number, payload: unknown) => ({
    ok: status < 400,
    status,
    json: async () => payload,
    text: async () => JSON.stringify(payload),
  });
  vi.stubGlobal(
    'fetch',
    vi.fn().mockImplementation(async (url: string, init: RequestInit = {}) => {
      const method = (init.method ?? 'GET').toUpperCase();
      calls.push({ url, method, body: init.body as string | undefined });
      if (url === '/api/v1/auth/csrf/') return respond(200, { csrfToken: 'token' });
      if (url === '/api/v1/handbook/sections/') return respond(200, contents);
      if (url === '/api/v1/handbook/articles/what-it-is/') return respond(200, article);
      if (method === 'POST') return respond(201, { ...article, slug: 'git-flow' });
      return respond(404, {});
    }),
  );
  render(
    <ThemeProvider>
      <LanguageProvider>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="/handbook" element={<HandbookPage />} />
            <Route path="/handbook/:slug" element={<HandbookPage />} />
          </Routes>
        </MemoryRouter>
      </LanguageProvider>
    </ThemeProvider>,
  );
  return calls;
}

describe('HandbookPage', () => {
  beforeEach(() => {
    window.localStorage.clear();
    role.value = 'read_only';
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: vi.fn().mockReturnValue({ matches: false }),
    });
  });

  it('opens the first article from the API with its paragraphs and no edit controls', async () => {
    renderHandbook('/handbook');
    expect(await screen.findByRole('heading', { name: 'What the OS is' })).toBeInTheDocument();
    expect(screen.getByText('One place for the company.')).toBeInTheDocument();
    expect(screen.getByText('People and agents work here.')).toBeInTheDocument();
    const contents = screen.getByRole('navigation', { name: 'Handbook contents' });
    expect(within(contents).getByRole('link', { name: 'What the OS is' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(screen.queryByRole('button', { name: 'Add article' })).not.toBeInTheDocument();
  });

  it('says the handbook is empty when the API has no sections', async () => {
    renderHandbook('/handbook', []);
    expect(await screen.findByText('The handbook has no articles yet')).toBeInTheDocument();
  });

  it('reports an article the API does not know', async () => {
    renderHandbook('/handbook/missing');
    expect(
      await screen.findByText('This article does not exist or was removed.'),
    ).toBeInTheDocument();
  });

  it('lets the owner add an article with both languages', async () => {
    role.value = 'owner';
    const user = userEvent.setup();
    const calls = renderHandbook('/handbook/what-it-is');
    await user.click(await screen.findByRole('button', { name: 'Add article' }));
    await user.type(screen.getByRole('textbox', { name: /Title in English/ }), 'Git flow');
    await user.type(screen.getByRole('textbox', { name: /Title in Spanish/ }), 'Flujo git');
    await user.type(screen.getByRole('textbox', { name: /Address/ }), 'git-flow');
    await user.type(screen.getByRole('textbox', { name: /Text in English/ }), 'Branch from dev.');
    await user.type(screen.getByRole('textbox', { name: /Text in Spanish/ }), 'Rama desde dev.');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(calls.some((call) => call.method === 'POST')).toBe(true));
    const post = calls.find((call) => call.method === 'POST');
    expect(post?.url).toBe('/api/v1/handbook/articles/');
    expect(JSON.parse(post?.body ?? '{}')).toMatchObject({
      section: 1,
      slug: 'git-flow',
      title_en: 'Git flow',
      title_es: 'Flujo git',
      body_en: 'Branch from dev.',
      body_es: 'Rama desde dev.',
      module: '',
    });
  });
});
