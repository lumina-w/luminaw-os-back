import type { Prisma } from '@prisma/client';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { cache } from 'react';

import { ArticleActions } from '@/components/article/ArticleActions';
import { Comments, type CommentNode } from '@/components/article/Comments';
import { ReadingProgress } from '@/components/article/ReadingProgress';
import { ShareCard } from '@/components/article/ShareCard';
import { Toc } from '@/components/article/Toc';
import { Avatar } from '@/components/Avatar';
import { Byline } from '@/components/Byline';
import { CoverArt } from '@/components/CoverArt';
import { IconArrowLeft, IconArrowRight, IconClock } from '@/components/icons';
import { JsonLd } from '@/components/JsonLd';
import { MarkdownBody } from '@/components/MarkdownBody';
import { Newsletter } from '@/components/Newsletter';
import { AlternateLinks } from '@/i18n/alternates';
import type { Locale } from '@/i18n/config';
import Link from '@/i18n/client';
import { fmt } from '@/i18n/format';
import { toPublicPath } from '@/i18n/paths';
import { DEFAULT_OG_IMAGES, localizedMetadata } from '@/i18n/seo';
import { absoluteUrl, getLocale, getT } from '@/i18n/server';
import { db, publicAuthorSelect } from '@/lib/db';
import { getCategory } from '@/lib/categories';
import { fmtDateLong, initials } from '@/lib/format';
import { extractToc } from '@/lib/markdown';
import { categoryName, getPublishedPosts, summaryInclude, toSummary } from '@/lib/posts';
import { getCurrentUser } from '@/lib/session';
import { blogPostingJsonLd, breadcrumbJsonLd, IN_LANGUAGE, wasUpdated } from '@/lib/seo';
import { DEFAULT_OG_IMAGE, SITE, SITE_URL } from '@/lib/site';
import { interactionId, versionsOf } from '@/lib/translations';

const getPost = cache(async (lang: Locale, slug: string) =>
  db.post.findUnique({
    where: { lang_slug: { lang, slug } },
    include: {
      ...summaryInclude,
      author: { select: publicAuthorSelect },
    },
  }),
);

type CommentRow = Prisma.CommentGetPayload<{
  include: { author: { select: { id: true; username: true; name: true; avatar: true } } };
}>;

/**
 * Comentarios que ve quien mira: los publicados; además, la autora ve los suyos
 * retenidos y la admin ve todos los retenidos (para tener contexto al aprobar).
 */
async function loadComments(postId: string, viewer: { id: string; isAdmin: boolean } | null): Promise<CommentRow[]> {
  const visible: Prisma.CommentWhereInput[] = [{ status: 'published' }];
  if (viewer?.isAdmin) visible.push({ status: 'pending' });
  else if (viewer) visible.push({ status: 'pending', authorId: viewer.id });
  return db.comment.findMany({
    where: { postId, OR: visible },
    include: { author: { select: { id: true, username: true, name: true, avatar: true } } },
    orderBy: { createdAt: 'asc' },
  });
}

type Params = Promise<{ slug: string }>;

/** Versiones publicadas de un post: ruta interna de cada idioma (para hreflang y el selector de idioma). */
const getVersionPaths = cache(async (id: string, translationOfId: string | null) => {
  const versions = await versionsOf({ id, translationOfId });
  return Object.fromEntries(
    versions.filter((v) => v.status === 'published').map((v) => [v.lang, `/posts/${v.slug}`]),
  ) as Partial<Record<Locale, string>>;
});

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const [{ slug }, locale] = await Promise.all([params, getLocale()]);
  const { t } = await getT();
  const post = await getPost(locale, slug);
  if (!post || post.status !== 'published') return { title: post ? post.title : t.post.notFoundTitle, robots: { index: false } };
  const paths = await getVersionPaths(post.id, post.translationOfId);
  const seo = localizedMetadata(locale, `/posts/${post.slug}`, paths);
  const image = post.cover ?? DEFAULT_OG_IMAGE;
  return {
    title: post.title,
    description: post.description,
    // `alternates` del post reemplaza al del layout: se repite el feed.
    alternates: seo.alternates,
    openGraph: {
      ...seo.openGraph,
      type: 'article',
      title: post.title,
      description: post.description,
      publishedTime: post.publishedAt?.toISOString(),
      modifiedTime: post.updatedAt.toISOString(),
      authors: [post.author.name],
      ...(post.tags.length > 0 && { tags: post.tags }),
      section: categoryName(post.category, locale),
      // El openGraph del post reemplaza al del layout, así que la imagen por
      // defecto se repite aquí cuando no hay portada.
      images: post.cover ? [{ url: image, alt: post.title }] : DEFAULT_OG_IMAGES,
    },
    twitter: { card: 'summary_large_image', title: post.title, description: post.description, images: [image] },
  };
}

function buildTree(flat: CommentRow[]): CommentNode[] {
  const nodes = new Map<string, CommentNode>();
  for (const c of flat) {
    nodes.set(c.id, {
      id: c.id,
      body: c.body,
      createdAt: c.createdAt.toISOString(),
      parentId: c.parentId,
      pending: c.status === 'pending',
      author: { ...c.author, initials: initials(c.author.name) },
      replies: [],
    });
  }
  const roots: CommentNode[] = [];
  for (const node of nodes.values()) {
    const parent = node.parentId ? nodes.get(node.parentId) : null;
    if (parent) parent.replies.push(node);
    else roots.push(node);
  }
  return roots;
}

export default async function PostPage({ params }: { params: Params }) {
  const [{ slug }, locale] = await Promise.all([params, getLocale()]);
  const { t } = await getT();
  const tp = t.post.article;
  const [post, viewer] = await Promise.all([getPost(locale, slug), getCurrentUser()]);
  if (!post) notFound();

  const isPublished = post.status === 'published';
  // Likes, guardados y comentarios viven en el post original (id de interacción).
  const postId = interactionId(post);
  const comments = isPublished ? await loadComments(postId, viewer) : [];
  // Borradores: solo el autor. En revisión o devueltos: autor y admin.
  const canPreview = viewer && (viewer.id === post.authorId || (viewer.isAdmin && post.status !== 'draft'));
  if (!isPublished && !canPreview) notFound();

  const summary = toSummary(post);
  const author = post.author;
  const toc = extractToc(post.body);
  const url = absoluteUrl(`/posts/${post.slug}`, locale);
  const versionPaths = isPublished ? await getVersionPaths(post.id, post.translationOfId) : {};
  const otherLang: Locale = locale === 'es' ? 'en' : 'es';
  const otherPath = versionPaths[otherLang];
  const publicPathEs = versionPaths.es ? toPublicPath(versionPaths.es, 'es') : undefined;
  const publicPathEn = versionPaths.en ? toPublicPath(versionPaths.en, 'en') : undefined;

  const sameCategory = isPublished
    ? await getPublishedPosts(locale, { category: post.category, id: { not: post.id } })
    : [];
  const related =
    sameCategory.length > 0
      ? sameCategory.slice(0, 3)
      : isPublished
        ? (await getPublishedPosts(locale, { id: { not: post.id } })).slice(0, 3)
        : [];

  return (
    <article className="article">
      {isPublished && (
        <>
          <JsonLd
            data={blogPostingJsonLd({
              siteUrl: SITE_URL,
              mainSite: SITE.mainSite,
              url,
              headline: post.title,
              description: post.description,
              inLanguage: IN_LANGUAGE[locale],
              datePublished: (post.publishedAt ?? post.createdAt).toISOString(),
              dateModified: post.updatedAt.toISOString(),
              image: new URL(post.cover ?? DEFAULT_OG_IMAGE, SITE_URL).toString(),
              articleSection: summary.categoryName,
              keywords: post.tags,
              wordCount: post.body.trim().split(/\s+/).length,
              author: { name: post.author.name, url: absoluteUrl(`/profile/${post.author.username}`, locale) },
              blogUrl: absoluteUrl('/', locale),
              publisherName: SITE.brand,
              logoUrl: `${SITE_URL}/brand/logo.webp`,
              translation: otherPath
                ? { url: absoluteUrl(otherPath, otherLang), inLanguage: IN_LANGUAGE[otherLang], isTranslation: Boolean(post.translationOfId) }
                : undefined,
            })}
          />
          <JsonLd
            data={breadcrumbJsonLd([
              { name: t.nav.home, url: absoluteUrl('/', locale) },
              { name: summary.categoryName, url: absoluteUrl(`/category/${getCategory(post.category)?.slug ?? 'ai'}`, locale) },
              { name: post.title, url },
            ])}
          />
        </>
      )}
      {publicPathEs && publicPathEn && <AlternateLinks links={{ es: publicPathEs, en: publicPathEn }} />}
      <ReadingProgress />
      <header className="article__hero">
        <div className="container container--narrow">
          {!isPublished && (
            <div className="notice" style={{ marginBottom: '24px' }}>
              <strong>{tp.previewLabel}</strong> {(tp.status as Record<string, string>)[post.status] ?? ''}
              {post.status === 'rejected' && post.reviewNote && <> {fmt(tp.note, { note: post.reviewNote })}</>}{' '}
              {viewer?.id === post.authorId && <Link href={`/write/${postId}`}>{tp.edit}</Link>}
            </div>
          )}
          <div className="article__context">
            <Link className="article__back" href="/">
              <IconArrowLeft size={13} stroke={2} /> {tp.back}
            </Link>
            <Link className="tag" href={`/category/${getCategory(post.category)?.slug ?? 'ai'}`}>
              {summary.categoryName}
            </Link>
            <span className="meta">
              <time dateTime={summary.date}>{fmtDateLong(summary.date, locale)}</time>
            </span>
            {isPublished && wasUpdated(post.publishedAt, post.updatedAt) && (
              <span className="meta">
                <time dateTime={post.updatedAt.toISOString()}>
                  {fmt(tp.updated, { date: fmtDateLong(post.updatedAt.toISOString(), locale) })}
                </time>
              </span>
            )}
            <span className="meta">
              <IconClock size={12} stroke={2} style={{ marginRight: '4px', verticalAlign: 'middle' }} />{' '}
              {fmt(tp.readTime, { n: summary.readMinutes })}
            </span>
          </div>
          <h1 className="article__title">{post.title}</h1>
          <p className="article__lead">{post.description}</p>
          <div className="article__meta">
            <Byline author={summary.author} size="lg" />
            {isPublished && <ArticleActions postId={postId} likes={summary.likes} title={post.title} url={url} />}
          </div>
        </div>
      </header>

      <div className="article__cover">
        <CoverArt cover={summary.coverArt} image={post.cover} alt={post.title} priority sizes="100vw" />
      </div>

      <div className="container container--wide">
        <div className="article__layout">
          <aside className="article__toc-col">
            <Toc items={toc} />
          </aside>

          <div className="prose">
            <MarkdownBody source={post.body} />
            {post.tags.length > 0 && (
              <>
                <hr />
                <div className="prose-tags">
                  {post.tags.map((t) => (
                    <Link key={t} className="tag tag--ghost" href={`/search?q=${encodeURIComponent(t)}`}>
                      #{t}
                    </Link>
                  ))}
                </div>
              </>
            )}
          </div>

          <aside className="article__author-col" aria-label={tp.aboutAuthor}>
            <div className="author-card">
              <div className="author-card__head">
                <Avatar name={author.name} initials={summary.author.initials} avatar={author.avatar} size="lg" />
                <div>
                  <div className="author-card__name">{author.name}</div>
                  {author.headline && <div className="author-card__role">{author.headline}</div>}
                </div>
              </div>
              {author.bio && <p className="author-card__bio">{author.bio}</p>}
              <Link className="author-card__link" rel="author" href={`/profile/${author.username}`}>
                {tp.allPosts} <IconArrowRight size={12} stroke={2} />
              </Link>
            </div>

            {isPublished && <ShareCard title={post.title} url={url} />}

            {related.length > 0 && (
              <div className="share-card">
                <div className="share-card__label">{tp.related}</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', marginTop: '8px' }}>
                  {related.map((r) => (
                    <Link key={r.id} href={`/posts/${r.slug}`} className="plain" style={{ cursor: 'pointer' }}>
                      <div
                        style={{
                          fontFamily: 'ui-monospace, monospace',
                          fontSize: '10.5px',
                          letterSpacing: '0.16em',
                          textTransform: 'uppercase',
                          color: 'var(--brand-blue)',
                          marginBottom: '4px',
                        }}
                      >
                        {r.categoryName}
                      </div>
                      <div
                        style={{
                          fontFamily: 'var(--font-display)',
                          fontWeight: 700,
                          fontSize: '15px',
                          letterSpacing: '-0.015em',
                          color: 'var(--text-primary)',
                          lineHeight: 1.2,
                        }}
                      >
                        {r.title}
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </aside>
        </div>
      </div>

      {isPublished && <Comments postId={postId} initial={buildTree(comments)} />}

      <Newsletter />
    </article>
  );
}
