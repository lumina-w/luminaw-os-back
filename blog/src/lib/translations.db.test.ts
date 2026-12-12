// Prueba contra una base real: la traducción automática crea una fila `Post`
// enlazada al original. Solo corre si TEST_DATABASE_URL está definida, con las
// migraciones aplicadas; en CI se omite. `translatePost` se reemplaza por un
// doble: no se llama a la API de Anthropic.
//   TEST_DATABASE_URL=postgresql://... npm test
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

const url = process.env.TEST_DATABASE_URL;
if (url) process.env.DATABASE_URL = url;

vi.mock('next/server', () => ({ after: (fn: () => unknown) => fn() }));
vi.mock('@/lib/translate', () => ({
  translationEnabled: () => true,
  translatePost: async (post: { title: string; description: string; body: string; tags: string[] }, from: string, to: string) => ({
    title: `[${to}] ${post.title}`,
    description: `[${to}] ${post.description}`,
    body: `[${from}->${to}] ${post.body}`,
    tags: post.tags.map((t) => `${t}-${to}`),
  }),
}));

describe.skipIf(!url)('syncTranslation (database)', () => {
  let db: typeof import('@/lib/db').db;
  let sync: typeof import('@/lib/translations');
  const suffix = `t${Date.now()}`;
  const ids: string[] = [];
  let authorId = '';

  beforeAll(async () => {
    ({ db } = await import('@/lib/db'));
    sync = await import('@/lib/translations');
    const author = await db.user.create({
      data: { email: `${suffix}@test.dev`, username: suffix, name: 'Test', locale: 'es' },
    });
    authorId = author.id;
  });

  afterAll(async () => {
    await db.post.deleteMany({ where: { authorId } });
    await db.user.delete({ where: { id: authorId } });
    await db.$disconnect();
  });

  async function original(slug: string, overrides: Record<string, unknown> = {}) {
    const post = await db.post.create({
      data: {
        slug,
        lang: 'es',
        title: 'Un título',
        description: 'Una descripción suficientemente larga.',
        body: 'Cuerpo del post.',
        category: 'producto',
        tags: ['uno'],
        status: 'published',
        authorId,
        publishedAt: new Date('2026-05-01T17:00:00Z'),
        ...overrides,
      },
    });
    ids.push(post.id);
    return post;
  }

  it('creates the other-language version for a published post and keeps it in sync', async () => {
    const post = await original(`${suffix}-uno`);
    expect(await sync.syncTranslation(post.id)).toBe('translated');

    const translation = await db.post.findUnique({
      where: { translationOfId_lang: { translationOfId: post.id, lang: 'en' } },
    });
    expect(translation).toMatchObject({
      lang: 'en',
      title: '[en] Un título',
      status: 'published',
      authorId,
      category: 'producto',
      tags: ['uno-en'],
      publishedAt: post.publishedAt,
    });
    expect(translation!.slug).toMatch(/^en-un-titulo/);
    expect(sync.interactionId(translation!)).toBe(post.id);

    // Editar el original actualiza la traducción sin cambiar su slug ni crear otra.
    await db.post.update({ where: { id: post.id }, data: { body: 'Cuerpo nuevo.' } });
    await sync.syncTranslation(post.id);
    const updated = await db.post.findMany({ where: { translationOfId: post.id } });
    expect(updated).toHaveLength(1);
    expect(updated[0].body).toBe('[es->en] Cuerpo nuevo.');
    expect(updated[0].slug).toBe(translation!.slug);
  });

  it('uses the banner of the other language when the original has one, and the same cover otherwise', async () => {
    const same = await original(`${suffix}-cover-a`, { cover: '/images/a.webp' });
    await sync.syncTranslation(same.id);
    expect((await db.post.findFirstOrThrow({ where: { translationOfId: same.id } })).cover).toBe('/images/a.webp');

    const own = await original(`${suffix}-cover-b`, { cover: '/images/b-es.webp', coverTranslated: '/images/b-en.webp' });
    await sync.syncTranslation(own.id);
    expect((await db.post.findFirstOrThrow({ where: { translationOfId: own.id } })).cover).toBe('/images/b-en.webp');
  });

  it('hides the translation while the original is not published', async () => {
    const post = await original(`${suffix}-dos`);
    await sync.syncTranslation(post.id);
    await db.post.update({ where: { id: post.id }, data: { status: 'pending' } });
    await sync.syncTranslation(post.id);
    const translation = await db.post.findFirst({ where: { translationOfId: post.id } });
    expect(translation!.status).toBe('pending');
  });

  it('does nothing for a draft and never translates a translation', async () => {
    const draft = await original(`${suffix}-tres`, { status: 'draft', publishedAt: null });
    expect(await sync.syncTranslation(draft.id)).toBe('skipped');
    expect(await db.post.count({ where: { translationOfId: draft.id } })).toBe(0);

    const post = await original(`${suffix}-cuatro`);
    await sync.syncTranslation(post.id);
    const translation = await db.post.findFirstOrThrow({ where: { translationOfId: post.id } });
    expect(await sync.syncTranslation(translation.id)).toBe('skipped');
  });

  it('gets a free slug per language and deletes the translation with the original', async () => {
    const a = await original(`${suffix}-a`, { title: 'Mismo título' });
    const b = await original(`${suffix}-b`, { title: 'Mismo título' });
    await sync.syncTranslation(a.id);
    await sync.syncTranslation(b.id);
    const slugs = (await db.post.findMany({ where: { translationOfId: { in: [a.id, b.id] } } })).map((p) => p.slug).sort();
    expect(new Set(slugs).size).toBe(2);

    await db.post.delete({ where: { id: a.id } });
    expect(await db.post.count({ where: { translationOfId: a.id } })).toBe(0);
  });

  it('builds the post path in the recipient language', () => {
    const versions = [
      { lang: 'es', slug: 'bienvenida' },
      { lang: 'en', slug: 'welcome' },
    ];
    expect(sync.postPathFor(versions, 'en', versions[0], '#c')).toBe('/posts/welcome#c');
    expect(sync.postPathFor(versions.slice(0, 1), 'en', versions[0])).toBe('/posts/bienvenida');
  });
});
