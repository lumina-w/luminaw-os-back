import type { Metadata } from 'next';

import { deleteUser, reactivateUser, suspendUser } from '@/app/admin/actions';
import { DeleteUserForm, SuspendForm } from '@/components/AdminForms';
import { Pagination } from '@/components/Pagination';
import Link from '@/i18n/client';
import { isLocale, LOCALE_LABEL } from '@/i18n/config';
import { fmt, pluralize } from '@/i18n/format';
import { getT } from '@/i18n/server';
import { localizedMetadata } from '@/i18n/seo';
import { isAdminEmail } from '@/lib/auth';
import { db } from '@/lib/db';
import { fmtDate, fmtRelative } from '@/lib/format';
import { paginate, parsePage } from '@/lib/pagination';
import { requireAdmin } from '@/lib/session';

export async function generateMetadata(): Promise<Metadata> {
  const { t, locale } = await getT();
  return {
    title: t.admin.meta.usersTitle,
    robots: { index: false },
    ...localizedMetadata(locale, '/admin/users'),
  };
}

const PER_PAGE = 20;

type SearchParams = Promise<{ q?: string; page?: string }>;

export default async function AdminUsersPage({ searchParams }: { searchParams: SearchParams }) {
  const admin = await requireAdmin();
  const { t, locale } = await getT();
  const a = t.admin;
  const params = await searchParams;
  const q = (params.q ?? '').trim().slice(0, 80);

  const where = q
    ? {
        OR: [
          { name: { contains: q, mode: 'insensitive' as const } },
          { username: { contains: q, mode: 'insensitive' as const } },
          { email: { contains: q, mode: 'insensitive' as const } },
        ],
      }
    : {};
  const [total, suspended] = await Promise.all([
    db.user.count({ where }),
    db.user.count({ where: { suspendedAt: { not: null } } }),
  ]);
  const { page, totalPages, skip, take } = paginate(total, parsePage(params.page), PER_PAGE);
  // Aquí sí se lee el correo: la página es solo para la admin y no viaja a ningún client component.
  const users = await db.user.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    skip,
    take,
    select: {
      id: true,
      name: true,
      username: true,
      email: true,
      emailVerified: true,
      locale: true,
      suspendedAt: true,
      suspendedReason: true,
      createdAt: true,
      _count: { select: { posts: true, comments: true } },
    },
  });
  const now = new Date();

  return (
    <>
      <section className="section-hero">
        <div className="container">
          <div className="section-hero__kicker">{a.kicker}</div>
          <h1 className="section-hero__h">
            <em>{a.meta.usersTitle}</em>.
          </h1>
          <p className="section-hero__sub">{a.users.sub}</p>
          <div className="section-hero__meta">
            <span>
              <strong>{total}</strong> {q ? a.users.matches : pluralize(a.users.accounts, total)}
            </span>
            <span>
              <strong>{suspended}</strong> {pluralize(a.users.suspendedCount, suspended)}
            </span>
            <Link href="/admin">{a.users.back}</Link>
          </div>
        </div>
      </section>

      <section className="page-section">
        <div className="container">
          <div className="panel">
            <form
              method="get"
              style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '8px' }}
            >
              <input
                name="q"
                className="input"
                defaultValue={q}
                placeholder={a.users.searchPlaceholder}
                aria-label={a.users.searchLabel}
                style={{ flex: 1, minWidth: '220px' }}
              />
              <button type="submit" className="btn-secondary btn-sm">
                {a.users.search}
              </button>
              {q && (
                <Link className="comment__action" href="/admin/users">
                  {a.users.clear}
                </Link>
              )}
            </form>

            {users.length === 0 ? (
              <p className="empty">{q ? a.users.emptyMatching : a.users.empty}</p>
            ) : (
              <div className="item-list">
                {users.map((u) => {
                  const isAdminAccount = u.id === admin.id || isAdminEmail(u.email);
                  return (
                    <div className="item" key={u.id} data-testid={`user-${u.username}`}>
                      <div>
                        <Link className="item__title" href={`/profile/${u.username}`}>
                          {u.name}
                        </Link>
                        <div className="item__meta">
                          <span>@{u.username}</span>
                          <span>{u.email}</span>
                          {isAdminAccount && (
                            <span className="status status--published">{a.users.admin}</span>
                          )}
                          {u.suspendedAt ? (
                            <span className="status status--rejected">{a.users.suspended}</span>
                          ) : !u.emailVerified ? (
                            <span className="status">{a.users.unverified}</span>
                          ) : null}
                          <span
                            className="status"
                            title={fmt(a.users.language, {
                              language: LOCALE_LABEL[isLocale(u.locale) ? u.locale : 'es'],
                            })}
                          >
                            {(isLocale(u.locale) ? u.locale : 'es').toUpperCase()}
                          </span>
                          <span>
                            {u._count.posts} {pluralize(a.users.posts, u._count.posts)} ·{' '}
                            {u._count.comments}{' '}
                            {pluralize(a.users.commentsCount, u._count.comments)}
                          </span>
                          <span title={fmtDate(u.createdAt, locale)}>
                            {fmt(a.users.since, { when: fmtRelative(u.createdAt, locale, now) })}
                          </span>
                        </div>
                        {u.suspendedAt && u.suspendedReason && (
                          <p className="item__note">
                            {fmt(a.users.reason, { reason: u.suspendedReason })}
                          </p>
                        )}
                      </div>
                      {!isAdminAccount && (
                        <div className="item__actions">
                          {u.suspendedAt ? (
                            <form action={reactivateUser.bind(null, u.id)}>
                              <button type="submit" className="btn-secondary btn-sm">
                                {a.users.reactivate}
                              </button>
                            </form>
                          ) : (
                            <SuspendForm action={suspendUser.bind(null, u.id)} />
                          )}
                          <DeleteUserForm
                            action={deleteUser.bind(null, u.id)}
                            username={u.username}
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
            <Pagination
              basePath="/admin/users"
              params={{ q: q || undefined }}
              page={page}
              totalPages={totalPages}
            />
          </div>
        </div>
      </section>
    </>
  );
}
