import type { Metadata } from 'next';
import NextLink from 'next/link';

import Link from '@/i18n/client';
import { LOCALE_LABEL, isLocale } from '@/i18n/config';
import { fmt, pluralize } from '@/i18n/format';
import { toPublicPath } from '@/i18n/paths';
import { localizedMetadata } from '@/i18n/seo';
import { getT } from '@/i18n/server';
import { PasswordForm, ProfileForm } from '@/components/AccountForms';
import { DeletePostButton } from '@/components/DeletePostButton';
import { PostRow } from '@/components/PostRow';
import { db } from '@/lib/db';
import { fmtDate } from '@/lib/format';
import { categoryName, getPostsByInteractionIds } from '@/lib/posts';
import { requireUser } from '@/lib/session';
import { versionsOf } from '@/lib/translations';

export async function generateMetadata(): Promise<Metadata> {
  const { t, locale } = await getT();
  return { title: t.account.meta.title, robots: { index: false }, ...localizedMetadata(locale, '/me') };
}

const postLang = (lang: string) => (isLocale(lang) ? lang : 'es');

type SearchParams = Promise<{ welcome?: string; submitted?: string }>;

export default async function MePage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const current = await requireUser('/me');
  const { t, locale } = await getT();
  const a = t.account;
  const [user, posts, favorites] = await Promise.all([
    db.user.findUniqueOrThrow({
      where: { id: current.id },
      select: { name: true, username: true, headline: true, bio: true, avatar: true, links: true, passwordHash: true, locale: true },
    }),
    // Solo los originales: las traducciones se editan desde su original.
    db.post.findMany({ where: { authorId: current.id, translationOfId: null }, orderBy: { updatedAt: 'desc' } }),
    db.favorite.findMany({
      where: { userId: current.id, post: { status: 'published' } },
      orderBy: { createdAt: 'desc' },
      select: { postId: true },
    }),
  ]);
  // El postId de un guardado es el id del original: se muestra su versión en el idioma actual.
  const saved = await getPostsByInteractionIds(
    locale,
    favorites.map((f) => f.postId),
  );
  // Las versiones publicadas de cada post publicado, para enlazar las dos.
  const versions = new Map(
    await Promise.all(
      posts
        .filter((p) => p.status === 'published')
        .map(async (p) => [p.id, (await versionsOf(p)).filter((v) => v.status === 'published')] as const),
    ),
  );

  return (
    <>
      <section className="section-hero">
        <div className="container">
          <div className="section-hero__kicker">{a.hero.kicker}</div>
          <h1 className="section-hero__h">
            {a.hero.greeting} <em>{user.name.split(' ')[0]}</em>.
          </h1>
          <p className="section-hero__sub">{a.hero.sub}</p>
          <div className="section-hero__meta">
            <span>
              <strong>{posts.length}</strong> {pluralize(a.hero.posts, posts.length)}
            </span>
            <span>
              <strong>{saved.length}</strong> {a.hero.saved}
            </span>
            <Link href={`/profile/${user.username}`} style={{ textTransform: 'none', letterSpacing: 0 }}>
              {a.hero.publicProfile}
            </Link>
          </div>
        </div>
      </section>

      <section className="page-section">
        <div className="container">
          {params.welcome && (
            <div className="notice" style={{ marginBottom: '24px' }}>
              {a.welcome}
            </div>
          )}
          {params.submitted && (
            <div className="notice" style={{ marginBottom: '24px' }}>
              {a.submitted}
            </div>
          )}
          <div className="account-layout">
            <div>
              <div className="panel">
                <div className="panel__head">
                  <h2>{a.myPosts.title}</h2>
                  <Link className="btn-primary btn-sm" href="/write">
                    {a.myPosts.write}
                  </Link>
                </div>
                {posts.length === 0 ? (
                  <p className="empty">{a.myPosts.empty}</p>
                ) : (
                  <div className="item-list">
                    {posts.map((p) => (
                      <div className="item" key={p.id}>
                        <div>
                          <NextLink className="item__title" href={toPublicPath(`/posts/${p.slug}`, postLang(p.lang))}>
                            {p.title}
                          </NextLink>
                          <div className="item__meta">
                            <span className={`status status--${p.status}`}>{(a.status as Record<string, string>)[p.status] ?? p.status}</span>
                            <span>{categoryName(p.category, p.lang)}</span>
                            <span>{fmt(a.myPosts.edited, { date: fmtDate(p.updatedAt, locale) })}</span>
                            <span>{fmt(a.myPosts.language, { lang: LOCALE_LABEL[postLang(p.lang)] })}</span>
                          </div>
                          {(versions.get(p.id)?.length ?? 0) > 0 && (
                            <div className="item__meta">
                              {versions.get(p.id)!.map((v) => (
                                <NextLink
                                  key={v.id}
                                  className="comment__action plain"
                                  href={toPublicPath(`/posts/${v.slug}`, postLang(v.lang))}
                                >
                                  {fmt(a.myPosts.versions, { lang: LOCALE_LABEL[postLang(v.lang)] })}
                                </NextLink>
                              ))}
                            </div>
                          )}
                          {p.status === 'rejected' && p.reviewNote && (
                            <p className="item__note">{fmt(a.myPosts.adminNote, { note: p.reviewNote })}</p>
                          )}
                        </div>
                        <div className="item__actions">
                          <Link className="comment__action plain" href={`/write/${p.id}`}>
                            {a.myPosts.edit}
                          </Link>
                          <DeletePostButton postId={p.id} title={p.title} />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="panel">
                <div className="panel__head">
                  <h2>{a.savedPosts.title}</h2>
                  <span className="panel__count">{saved.length}</span>
                </div>
                {saved.length === 0 ? (
                  <p className="empty">{a.savedPosts.empty}</p>
                ) : (
                  <div className="post-list">
                    {saved.map((post) => (
                      <PostRow key={post.id} post={post} />
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div>
              <ProfileForm
                profile={{
                  name: user.name,
                  username: user.username,
                  headline: user.headline,
                  bio: user.bio,
                  avatar: user.avatar,
                  links: (user.links ?? {}) as Record<string, string>,
                  locale: isLocale(user.locale) ? user.locale : 'es',
                }}
              />
              <PasswordForm hasPassword={Boolean(user.passwordHash)} />
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
