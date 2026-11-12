import type { Metadata } from 'next';

import {
  approveComment,
  approvePost,
  rejectComment,
  rejectPost,
  revokeInvitation,
  toggleFeatured,
} from '@/app/admin/actions';
import {
  InvitationForm,
  NewsletterForm,
  RejectForm,
  RetranslateButton,
} from '@/components/AdminForms';
import Link from '@/i18n/client';
import { isLocale, LOCALE_LABEL, otherLocale, type Locale } from '@/i18n/config';
import { fmt, pluralize } from '@/i18n/format';
import { getT } from '@/i18n/server';
import { localizedMetadata } from '@/i18n/seo';
import { newsletterConfigured } from '@/lib/brevo';
import { db } from '@/lib/db';
import { fmtDate, fmtRelative } from '@/lib/format';
import { describeModerationReason } from '@/lib/moderation';
import { categoryName } from '@/lib/posts';
import { newsletterSender } from '@/lib/senders';
import { requireAdmin } from '@/lib/session';
import { postPathFor } from '@/lib/translations';

export async function generateMetadata(): Promise<Metadata> {
  const { t, locale } = await getT();
  return {
    title: t.admin.meta.title,
    robots: { index: false },
    ...localizedMetadata(locale, '/admin'),
  };
}

type Version = {
  id: string;
  lang: string;
  slug: string;
  status: string;
  translationOfId: string | null;
};

const asLocale = (lang: string): Locale => (isLocale(lang) ? lang : 'es');

export default async function AdminPage() {
  await requireAdmin();
  const { t, locale } = await getT();
  const a = t.admin;
  const [pending, pendingComments, published, publishedAll, invitations] = await Promise.all([
    db.post.findMany({
      where: { status: 'pending', translationOfId: null },
      orderBy: { submittedAt: 'asc' },
      include: { author: { select: { name: true, username: true } } },
    }),
    db.comment.findMany({
      where: { status: 'pending' },
      orderBy: { createdAt: 'asc' },
      include: {
        author: { select: { name: true, username: true } },
        post: { select: { title: true, slug: true, id: true, translationOfId: true } },
      },
    }),
    // Originales publicados, con el estado de su traducción.
    db.post.findMany({
      where: { status: 'published', translationOfId: null },
      orderBy: { publishedAt: 'desc' },
      include: { author: { select: { name: true, username: true } } },
    }),
    // Cada versión de idioma es un destino de newsletter propio.
    db.post.findMany({
      where: { status: 'published' },
      orderBy: { publishedAt: 'desc' },
      select: { id: true, title: true, lang: true, newsletterSentAt: true },
    }),
    db.invitation.findMany({ orderBy: { createdAt: 'desc' }, take: 30 }),
  ]);

  // Versiones (original y traducciones) de los posts que se muestran, en una sola consulta.
  const originalIds = [
    ...new Set([
      ...pending.map((p) => p.id),
      ...published.map((p) => p.id),
      ...pendingComments.map((c) => c.post.translationOfId ?? c.post.id),
    ]),
  ];
  const siblings: Version[] = originalIds.length
    ? await db.post.findMany({
        where: { translationOfId: { in: originalIds } },
        select: { id: true, lang: true, slug: true, status: true, translationOfId: true },
      })
    : [];
  const versionsFor = (post: { id: string; lang?: string; slug: string }) => [
    { lang: post.lang ?? 'es', slug: post.slug },
    ...siblings.filter((v) => v.translationOfId === post.id),
  ];
  const now = new Date();
  const newsletterReady = newsletterConfigured('es') || newsletterConfigured('en');
  const sender = newsletterSender();

  return (
    <>
      <section className="section-hero">
        <div className="container">
          <div className="section-hero__kicker">{a.kicker}</div>
          <h1 className="section-hero__h">
            {a.hero.titleBefore}
            <em>{a.hero.titleEm}</em>
            {a.hero.titleAfter}.
          </h1>
          <p className="section-hero__sub">{a.hero.sub}</p>
          <div className="section-hero__meta">
            <span>
              <strong>{pending.length}</strong> {a.hero.inReview}
            </span>
            <span>
              <strong>{pendingComments.length}</strong>{' '}
              {pluralize(a.hero.commentsInReview, pendingComments.length)}
            </span>
            <span>
              <strong>{published.length}</strong> {a.hero.published}
            </span>
            <Link href="/admin/users">{a.hero.manageUsers}</Link>
          </div>
        </div>
      </section>

      <section className="page-section">
        <div className="container">
          <div className="panel">
            <div className="panel__head">
              <h2>{a.pending.title}</h2>
              <span className="panel__count">{pending.length}</span>
            </div>
            {pending.length === 0 ? (
              <p className="empty">{a.pending.empty}</p>
            ) : (
              <div className="item-list">
                {pending.map((p) => {
                  const href = postPathFor(versionsFor(p), locale, p);
                  return (
                    <div className="item" key={p.id}>
                      <div>
                        <Link className="item__title" href={href}>
                          {p.title}
                        </Link>
                        <div className="item__meta">
                          <span className="status status--pending">{a.pending.status}</span>
                          <span className="status">{p.lang.toUpperCase()}</span>
                          <span>{categoryName(p.category, p.lang)}</span>
                          <span>
                            {a.pending.by}{' '}
                            <Link href={`/profile/${p.author.username}`}>{p.author.name}</Link>
                          </span>
                          <span>
                            {fmt(a.pending.sent, {
                              when: p.submittedAt ? fmtRelative(p.submittedAt, locale, now) : '',
                            })}
                          </span>
                          {p.publishedAt && <span>{a.pending.editOfPublished}</span>}
                        </div>
                        <p className="item__note">{p.description}</p>
                      </div>
                      <div className="item__actions">
                        <Link className="btn-secondary btn-sm" href={href}>
                          {a.pending.view}
                        </Link>
                        <form action={approvePost.bind(null, p.id)}>
                          <button type="submit" className="btn-primary btn-sm">
                            {a.pending.approve}
                          </button>
                        </form>
                        <RejectForm action={rejectPost.bind(null, p.id)} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="panel" id="comentarios">
            <div className="panel__head">
              <h2>{a.comments.title}</h2>
              <span className="panel__count">{pendingComments.length}</span>
            </div>
            {pendingComments.length === 0 ? (
              <p className="empty">{a.comments.empty}</p>
            ) : (
              <div className="item-list">
                {pendingComments.map((c) => {
                  const commentHref = postPathFor(
                    versionsFor({
                      id: c.post.translationOfId ?? c.post.id,
                      slug: c.post.slug,
                      lang: undefined,
                    }),
                    locale,
                    c.post,
                    '#comentarios',
                  );
                  return (
                    <div className="item" key={c.id}>
                      <div>
                        <p
                          className="item__note"
                          style={{
                            marginTop: 0,
                            whiteSpace: 'pre-wrap',
                            color: 'var(--text-primary)',
                          }}
                        >
                          {c.body}
                        </p>
                        <div className="item__meta">
                          <span className="status status--pending">{a.comments.held}</span>
                          {c.moderationReason && <span>{describeModerationReason(c.moderationReason, a.comments)}</span>}
                          <span>
                            {a.comments.by}{' '}
                            <Link href={`/profile/${c.author.username}`}>{c.author.name}</Link>
                          </span>
                          <span>
                            {a.comments.on} <Link href={commentHref}>{c.post.title}</Link>
                          </span>
                          <span>{fmtRelative(c.createdAt, locale, now)}</span>
                        </div>
                      </div>
                      <div className="item__actions">
                        <form action={approveComment.bind(null, c.id)}>
                          <button type="submit" className="btn-primary btn-sm">
                            {a.comments.approve}
                          </button>
                        </form>
                        <form action={rejectComment.bind(null, c.id)}>
                          <button type="submit" className="btn-secondary btn-sm">
                            {a.comments.reject}
                          </button>
                        </form>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="panel">
            <div className="panel__head">
              <h2>{a.published.title}</h2>
              <span className="panel__count">{a.published.hint}</span>
            </div>
            {published.length === 0 ? (
              <p className="empty">{a.published.empty}</p>
            ) : (
              <div className="item-list">
                {published.map((p) => {
                  const versions = versionsFor(p);
                  const target = otherLocale(asLocale(p.lang));
                  const translation = siblings.find(
                    (v) => v.translationOfId === p.id && v.lang === target,
                  );
                  const state = !translation
                    ? 'missing'
                    : translation.status === 'published'
                      ? 'translated'
                      : 'pending';
                  return (
                    <div className="item" key={p.id}>
                      <div>
                        <Link className="item__title" href={postPathFor(versions, locale, p)}>
                          {p.title}
                        </Link>
                        <div className="item__meta">
                          {p.featured && (
                            <span className="status status--pending">{a.published.featured}</span>
                          )}
                          <span
                            className="status"
                            title={fmt(a.published.originalIn, {
                              language: LOCALE_LABEL[asLocale(p.lang)],
                            })}
                          >
                            {p.lang.toUpperCase()}
                          </span>
                          <span>{categoryName(p.category, p.lang)}</span>
                          <span>{p.author.name}</span>
                          <span>{p.publishedAt ? fmtDate(p.publishedAt, locale) : ''}</span>
                          {p.newsletterSentAt && (
                            <span>
                              {fmt(a.published.newsletterSent, {
                                date: fmtDate(p.newsletterSentAt, locale),
                              })}
                            </span>
                          )}
                        </div>
                        <div className="item__meta">
                          <span>
                            {fmt(a.translation.label, { language: LOCALE_LABEL[target] })}:
                          </span>
                          <span
                            className={`status ${state === 'translated' ? 'status--published' : state === 'pending' ? 'status--pending' : ''}`}
                          >
                            {a.translation[state]}
                          </span>
                        </div>
                      </div>
                      <div className="item__actions">
                        <form action={toggleFeatured.bind(null, p.id)}>
                          <button type="submit" className="btn-secondary btn-sm">
                            {p.featured ? a.published.unfeature : a.published.feature}
                          </button>
                        </form>
                        <RetranslateButton postId={p.id} hasTranslation={state !== 'missing'} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="panel" id="newsletter">
            <div className="panel__head">
              <h2>{a.newsletter.title}</h2>
              <span className="panel__count">
                {newsletterReady ? a.newsletter.connected : a.newsletter.notConfigured}
              </span>
            </div>
            {newsletterReady && (
              <p className="field__hint" style={{ marginBottom: '12px' }}>
                {fmt(a.newsletter.sender, { name: sender.name, email: sender.email })}
              </p>
            )}
            {!newsletterReady ? (
              <p className="empty">{a.newsletter.configureHint}</p>
            ) : publishedAll.length === 0 ? (
              <p className="empty">{a.newsletter.emptyHint}</p>
            ) : (
              <NewsletterForm
                posts={publishedAll.map((p) => ({
                  id: p.id,
                  title: p.title,
                  lang: asLocale(p.lang),
                  sentAt: p.newsletterSentAt ? p.newsletterSentAt.toISOString() : null,
                }))}
              />
            )}
          </div>

          <div className="panel">
            <div className="panel__head">
              <h2>{a.invitations.title}</h2>
              <span className="panel__count">{invitations.length}</span>
            </div>
            <InvitationForm />
            {invitations.length > 0 && (
              <div className="item-list" style={{ marginTop: '20px' }}>
                {invitations.map((inv) => {
                  const state = inv.used ? 'used' : inv.expiresAt < now ? 'expired' : 'pending';
                  return (
                    <div className="item" key={inv.id}>
                      <div>
                        <div className="item__title" style={{ fontSize: '15px' }}>
                          {inv.email}
                        </div>
                        <div className="item__meta">
                          <span
                            className={`status ${state === 'pending' ? 'status--pending' : ''}`}
                          >
                            {a.invitations[state]}
                          </span>
                          <span>
                            {fmt(a.invitations.created, {
                              when: fmtRelative(inv.createdAt, locale, now),
                            })}
                          </span>
                        </div>
                      </div>
                      {!inv.used && (
                        <div className="item__actions">
                          <form action={revokeInvitation.bind(null, inv.id)}>
                            <button type="submit" className="comment__action">
                              {a.invitations.revoke}
                            </button>
                          </form>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
