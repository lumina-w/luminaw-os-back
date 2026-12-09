import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export interface ProfilePageProps {
  /** Usually a `PageHeader` with the avatar in `media`, links in `actions` and figures in `stats`. */
  header: ReactNode;
  /** The person's content: posts, projects, activity. */
  children: ReactNode;
  /** A side column from the large breakpoint (about, links), after the content below it. */
  aside?: ReactNode;
  className?: string;
}

/** A person or company page: header, content and an optional side column. */
export function ProfilePage({ header, children, aside, className }: ProfilePageProps) {
  return (
    <div
      className={cn(
        'w-page',
        'w-profile-page',
        aside != null && aside !== false ? 'w-profile-page--aside' : undefined,
        className,
      )}
    >
      {header}
      <div className="w-profile-page__layout">
        <div className="w-profile-page__content">{children}</div>
        {aside && <aside className="w-profile-page__aside">{aside}</aside>}
      </div>
    </div>
  );
}
