'use client';

import { Byline } from '@/components/Byline';
import { CoverArt } from '@/components/CoverArt';
import { IconBookmark, IconBookmarkFill } from '@/components/icons';
import { useViewer } from '@/components/ViewerProvider';
import Link, { useLocalizedRouter, useT } from '@/i18n/client';
import { getCategory } from '@/lib/categories';
import type { PostSummary } from '@/lib/posts';

export function PostCard({ post, size = 'default' }: { post: PostSummary; size?: 'default' | 'lg' }) {
  const router = useLocalizedRouter();
  const t = useT().home.card;
  const { bookmarks, toggleBookmark } = useViewer();
  const isBookmarked = bookmarks.has(post.id);
  const href = `/posts/${post.slug}`;
  const categoryHref = `/category/${getCategory(post.category)?.slug ?? 'ai'}`;

  return (
    <article className={`post-card ${size === 'lg' ? 'post-card--lg' : ''}`} onClick={() => router.push(href)}>
      <div className="post-card__cover">
        <CoverArt cover={post.coverArt} image={post.cover} />
      </div>
      <div className="post-card__body">
        <Link
          className="post-card__cat plain"
          href={categoryHref}
          onClick={(e) => e.stopPropagation()}
        >
          {post.categoryName}
        </Link>
        <h3 className="post-card__title">
          <Link href={href} onClick={(e) => e.stopPropagation()}>
            {post.title}
          </Link>
        </h3>
        <p className="post-card__excerpt">{post.excerpt}</p>
        <div className="post-card__footer">
          <Byline author={post.author} date={post.date} readMinutes={post.readMinutes} />
          <button
            className={`post-card__bookmark ${isBookmarked ? 'active' : ''}`}
            onClick={(e) => {
              e.stopPropagation();
              toggleBookmark(post.id);
            }}
            aria-label={isBookmarked ? t.unsave : t.save}
            aria-pressed={isBookmarked}
          >
            {isBookmarked ? <IconBookmarkFill size={16} /> : <IconBookmark size={16} />}
          </button>
        </div>
      </div>
    </article>
  );
}
