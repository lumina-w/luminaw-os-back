import type { Metadata } from 'next';

import { getT } from '@/i18n/server';
import { localizedMetadata } from '@/i18n/seo';
import { PostEditor } from '@/components/PostEditor';
import { requireUser } from '@/lib/session';

export async function generateMetadata(): Promise<Metadata> {
  const { t, locale } = await getT();
  return { title: t.editor.meta.writeTitle, robots: { index: false }, ...localizedMetadata(locale, '/write') };
}

export default async function WritePage() {
  const user = await requireUser('/write');
  const { t } = await getT();
  const p = t.editor.page;
  return (
    <>
      <section className="section-hero">
        <div className="container">
          <div className="section-hero__kicker">{p.kicker}</div>
          <h1 className="section-hero__h">
            {p.newTitle} <em>{p.newEm}</em>.
          </h1>
          <p className="section-hero__sub">{user.isAdmin ? p.subAdmin : p.subUser}</p>
        </div>
      </section>
      <section className="page-section">
        <div className="container container--narrow" style={{ maxWidth: '880px' }}>
          <PostEditor isAdmin={user.isAdmin} />
        </div>
      </section>
    </>
  );
}
