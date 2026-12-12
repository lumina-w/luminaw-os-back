'use client';

import { Avatar } from '@/components/Avatar';
import Link, { useLocale, useT } from '@/i18n/client';
import { fmt } from '@/i18n/format';
import { fmtDate } from '@/lib/format';
import type { AuthorSummary } from '@/lib/posts';

type Props = {
  author: AuthorSummary;
  date?: string;
  readMinutes?: number;
  size?: 'sm' | 'lg' | 'xl';
};

export function Byline({ author, date, readMinutes, size = 'sm' }: Props) {
  const locale = useLocale();
  const t = useT().home.card;
  return (
    <span className="byline">
      <Avatar name={author.name} initials={author.initials} avatar={author.avatar} size={size} />
      <span style={{ display: 'inline-flex', flexDirection: 'column', gap: '2px' }}>
        <Link
          href={`/profile/${author.username}`}
          className="byline__name plain"
          onClick={(e) => e.stopPropagation()}
        >
          {author.name}
        </Link>
        <span className="byline__meta">
          {date && <time dateTime={date}>{fmtDate(date, locale)}</time>}
          {readMinutes != null && ` · ${fmt(t.readMin, { n: readMinutes })}`}
        </span>
      </span>
    </span>
  );
}
