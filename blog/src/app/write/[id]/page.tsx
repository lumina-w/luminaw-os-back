import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { getT, redirectTo } from '@/i18n/server';
import { localizedMetadata } from '@/i18n/seo';
import { PostEditor } from '@/components/PostEditor';
import { db } from '@/lib/db';
import { isLocale } from '@/i18n/config';
import { requireUser } from '@/lib/session';

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const { t, locale } = await getT();
  return { title: t.editor.meta.editTitle, robots: { index: false }, ...localizedMetadata(locale, `/write/${id}`) };
}

export default async function EditPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser(`/write/${id}`);
  const post = await db.post.findUnique({ where: { id } });
  if (!post || post.authorId !== user.id) notFound();
  // Una traducción no se edita: se edita su original y se vuelve a traducir.
  if (post.translationOfId) return redirectTo(`/write/${post.translationOfId}`);

  const { t } = await getT();
  const p = t.editor.page;
  return (
    <>
      <section className="section-hero">
        <div className="container">
          <div className="section-hero__kicker">{p.kicker}</div>
          <h1 className="section-hero__h">
            {p.editTitle} <em>{p.editEm}</em>.
          </h1>
          <p className="section-hero__sub">{post.title}</p>
        </div>
      </section>
      <section className="page-section">
        <div className="container container--narrow" style={{ maxWidth: '880px' }}>
          <PostEditor
            isAdmin={user.isAdmin}
            post={{
              id: post.id,
              title: post.title,
              description: post.description,
              body: post.body,
              category: post.category,
              tags: post.tags,
              cover: post.cover,
              coverTranslated: post.coverTranslated,
              coverHasText: post.coverHasText,
              status: post.status,
              reviewNote: post.reviewNote,
              lang: isLocale(post.lang) ? post.lang : 'es',
              langLocked: post.publishedAt !== null,
            }}
          />
        </div>
      </section>
    </>
  );
}
