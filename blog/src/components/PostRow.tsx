'use client';

import { CoverArt } from '@/components/CoverArt';
import Link, { useLocale, useLocalizedRouter, useT } from '@/i18n/client';
import { fmt, pluralize } from '@/i18n/format';
import { fmtDate } from '@/lib/format';
import type { PostSummary } from '@/lib/posts';

export function PostRow({ post }: { post: PostSummary }) {
  const router = useLocalizedRouter();
  const locale = useLocale();
  const t = useT().home.card;
  const href = `/posts/${post.slug}`;
  return (
    <article className="post-row" onClick={() => router.push(href)}>
      <div className="post-row__cover">
        <CoverArt cover={post.coverArt} image={post.cover} />
      </div>
      <div className="post-row__copy">
        <div className="post-row__cat">{post.categoryName}</div>
        <h3 className="post-row__title">
          <Link href={href} onClick={(e) => e.stopPropagation()}>
            {post.title}
          </Link>
        </h3>
        <p className="post-row__excerpt">{post.excerpt}</p>
      </div>
      <div className="post-row__meta">
        <time dateTime={post.date}>{fmtDate(post.date, locale)}</time>
        <br />
        {fmt(t.readMin, { n: post.readMinutes })} · {post.comments}{' '}
        {pluralize(t.comments, post.comments)}
      </div>
    </article>
  );
}
