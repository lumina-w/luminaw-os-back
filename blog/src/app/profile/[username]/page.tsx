import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { cache } from 'react';

import { Avatar } from '@/components/Avatar';
import { JsonLd } from '@/components/JsonLd';
import { FollowButton } from '@/components/FollowButton';
import { IconGithub, IconLinkedin, IconPen, IconRSS, IconShare } from '@/components/icons';
import { Newsletter } from '@/components/Newsletter';
import { PostRow } from '@/components/PostRow';
import Link from '@/i18n/client';
import { fmt } from '@/i18n/format';
import { toPublicPath } from '@/i18n/paths';
import { localizedMetadata } from '@/i18n/seo';
import { absoluteUrl, getLocale, getT } from '@/i18n/server';
import { db, publicAuthorSelect } from '@/lib/db';
import { initials, yearOf } from '@/lib/format';
import { getPublishedPosts } from '@/lib/posts';
import { breadcrumbJsonLd, httpsUrlOrNull, IN_LANGUAGE, profilePageJsonLd, truncateDescription } from '@/lib/seo';
import { getCurrentUser } from '@/lib/session';

type Links = { website?: string; linkedin?: string; github?: string; x?: string };

const getProfile = cache((username: string) =>
  db.user.findUnique({ where: { username }, select: publicAuthorSelect }),
);

type Params = Promise<{ username: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { username } = await params;
  const [user, locale, { t }] = await Promise.all([getProfile(username), getLocale(), getT()]);
  if (!user) return { title: t.post.profileNotFoundTitle, robots: { index: false } };
  const description = truncateDescription(user.bio ?? fmt(t.seo.authorFallback, { name: user.name }));
  const seo = localizedMetadata(locale, `/profile/${user.username}`);
  const image = httpsUrlOrNull(user.avatar);
  return {
    title: user.name,
    description,
    ...seo,
    openGraph: {
      ...seo.openGraph,
      type: 'profile',
      title: user.name,
      description,
      ...(image && { images: [{ url: image, alt: user.name }] }),
    },
  };
}

function safeUrl(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.toString() : null;
  } catch {
    return null;
  }
}

export default async function ProfilePage({ params }: { params: Params }) {
  const [{ username }, locale] = await Promise.all([params, getLocale()]);
  const { t } = await getT();
  const tp = t.post.profile;
  const user = await getProfile(username);
  if (!user) notFound();

  // Solo los posts del idioma de la página: cada versión de un post es otra fila.
  const [posts, viewer] = await Promise.all([getPublishedPosts(locale, { authorId: user.id }), getCurrentUser()]);
  const isFollowing = viewer
    ? Boolean(
        await db.follow.findUnique({
          where: { followerId_followingId: { followerId: viewer.id, followingId: user.id } },
        }),
      )
    : false;
  const isSelf = viewer?.id === user.id;
  const links = (user.links ?? {}) as Links;
  const linkedin = safeUrl(links.linkedin);
  const github = safeUrl(links.github);
  const website = safeUrl(links.website);
  const minutes = posts.reduce((s, p) => s + p.readMinutes, 0);

  const profileUrl = absoluteUrl(`/profile/${user.username}`, locale);

  return (
    <>
      <JsonLd
        data={profilePageJsonLd({
          url: profileUrl,
          inLanguage: IN_LANGUAGE[locale],
          name: user.name,
          description: user.bio,
          jobTitle: user.headline,
          image: httpsUrlOrNull(user.avatar),
          sameAs: [linkedin, github, website].filter((u): u is string => Boolean(u)),
          dateCreated: user.createdAt.toISOString(),
        })}
      />
      <JsonLd
        data={breadcrumbJsonLd([
          { name: t.nav.home, url: absoluteUrl('/', locale) },
          { name: user.name, url: profileUrl },
        ])}
      />
      <section className="section-hero">
        <div className="container">
          <div className="section-hero__kicker">{tp.kicker}</div>
          <div className="author-hero">
            <div>
              <div className="author-hero__head">
                <Avatar name={user.name} initials={initials(user.name)} avatar={user.avatar} size="xl" />
                <div>
                  <h1 className="author-hero__h">{user.name}</h1>
                  {user.headline && <div className="author-hero__role">{user.headline}</div>}
                </div>
              </div>
              {user.bio && <p className="author-hero__bio">{user.bio}</p>}
              <div style={{ display: 'flex', gap: '8px', marginTop: '24px', flexWrap: 'wrap' }}>
                {isSelf ? (
                  <Link className="icon-btn plain" href="/me">
                    <IconPen size={14} /> {tp.editProfile}
                  </Link>
                ) : (
                  <FollowButton userId={user.id} initialFollowing={isFollowing} />
                )}
                {linkedin && (
                  <a className="icon-btn plain" href={linkedin} target="_blank" rel="noopener noreferrer">
                    <IconLinkedin size={14} /> LinkedIn
                    <span className="sr-only"> ({t.common.newTab})</span>
                  </a>
                )}
                {github && (
                  <a className="icon-btn plain" href={github} target="_blank" rel="noopener noreferrer">
                    <IconGithub size={14} /> GitHub
                    <span className="sr-only"> ({t.common.newTab})</span>
                  </a>
                )}
                {website && (
                  <a className="icon-btn plain" href={website} target="_blank" rel="noopener noreferrer">
                    <IconShare size={14} /> {tp.website}
                    <span className="sr-only"> ({t.common.newTab})</span>
                  </a>
                )}
                <a className="icon-btn plain" href={toPublicPath('/feed.xml', locale)}>
                  <IconRSS size={14} /> RSS
                </a>
              </div>
            </div>
            <div className="author-hero__stats">
              <div className="author-hero__stat">
                <div className="author-hero__stat-num">{posts.length}</div>
                <div className="author-hero__stat-label">{tp.stats.posts}</div>
              </div>
              <div className="author-hero__stat">
                <div className="author-hero__stat-num">{minutes}</div>
                <div className="author-hero__stat-label">{tp.stats.minutes}</div>
              </div>
              <div className="author-hero__stat">
                <div className="author-hero__stat-num">{yearOf(user.createdAt)}</div>
                <div className="author-hero__stat-label">{tp.stats.since}</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="sect-head">
            <div>
              <h2>{fmt(tp.postsOf, { name: user.name.split(' ')[0] })}</h2>
              <p className="sect-head__lead">{tp.lead}</p>
            </div>
          </div>
          {posts.length > 0 ? (
            <div className="post-list">
              {posts.map((p) => (
                <PostRow key={p.id} post={p} />
              ))}
            </div>
          ) : (
            <p className="empty">{tp.empty}</p>
          )}
        </div>
      </section>

      <Newsletter />
    </>
  );
}
