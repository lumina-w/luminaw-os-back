import type { Metadata } from 'next';

import Link from '@/i18n/client';
import { getT } from '@/i18n/server';
import { localizedMetadata } from '@/i18n/seo';
import { RefreshOnMount } from '@/components/RefreshOnMount';
import { db } from '@/lib/db';
import { fmtRelative } from '@/lib/format';
import { requireUser } from '@/lib/session';

export async function generateMetadata(): Promise<Metadata> {
  const { t, locale } = await getT();
  return {
    title: t.account.notificationsPage.meta.title,
    robots: { index: false },
    ...localizedMetadata(locale, '/notifications'),
  };
}

export default async function NotificationsPage() {
  const user = await requireUser('/notifications');
  const { t, locale } = await getT();
  const p = t.account.notificationsPage;
  const fallback: Record<string, string> = p.fallback;
  const notifications = await db.notification.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: 'desc' },
    take: 50,
  });
  const unreadIds = notifications.filter((n) => !n.read).map((n) => n.id);
  if (unreadIds.length > 0) {
    await db.notification.updateMany({ where: { id: { in: unreadIds } }, data: { read: true } });
  }

  return (
    <>
      <RefreshOnMount when={unreadIds.length > 0} />
      <section className="section-hero">
        <div className="container">
          <div className="section-hero__kicker">{p.kicker}</div>
          <h1 className="section-hero__h">{p.title}</h1>
          <p className="section-hero__sub">{p.sub}</p>
        </div>
      </section>
      <section className="section">
        <div className="container container--narrow">
          {notifications.length === 0 ? (
            <p className="empty">{p.empty}</p>
          ) : (
            <div className="item-list">
              {notifications.map((n) => {
                // `message` ya se guardó en el idioma de quien la recibe.
                const text = n.message ?? fallback[n.type] ?? p.fallbackDefault;
                return (
                  <div key={n.id} className={`notif ${unreadIds.includes(n.id) ? '' : 'notif--read'}`}>
                    <span className="notif__dot" aria-hidden="true" />
                    <p className="notif__text">{n.link ? <Link href={n.link}>{text}</Link> : text}</p>
                    <span className="notif__time">{fmtRelative(n.createdAt, locale)}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </>
  );
}
