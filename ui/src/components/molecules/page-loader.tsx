import { cn } from '../../lib/cn';

export type PageLoaderTone = 'brand' | 'canvas';

export interface PageLoaderProps {
  /** Shown while true; it fades out when it turns false. */
  active: boolean;
  /** Brand mark URL (`@lumina-w/w-ui/brands/<brand>/icon-192.png`). */
  mark: string;
  /**
   * `brand`: dark brand screen with a filling bar (Lúmina W page, Blog W, OS). `canvas`: the
   * page background of the current theme, mark only (wavival.dev).
   */
  tone?: PageLoaderTone;
  /** Draws the bar under the mark; on by default for `brand`. */
  progress?: boolean;
  /** Announced while active ("Loading page", "Cargando"). */
  label?: string;
  className?: string;
}

/**
 * Full-screen cover for the first load and for navigation between pages: the mark breathes
 * and, on `brand`, a blue bar fills under it. Render it once at the top of the body and drive
 * `active` with `pageLoaderTiming` and `internalNavigation`.
 */
export function PageLoader({
  active,
  mark,
  tone = 'brand',
  progress = tone === 'brand',
  label = 'Loading page',
  className,
}: PageLoaderProps) {
  return (
    <>
      <div
        aria-hidden="true"
        className={cn('w-page-loader', `w-page-loader--${tone}`, className)}
        data-active={active || undefined}
        data-surface={tone === 'brand' ? 'dark' : undefined}
      >
        <img alt="" className="w-page-loader__mark" height={48} src={mark} width={48} />
        {progress && (
          <span className="w-page-loader__bar">
            <span className="w-page-loader__fill" />
          </span>
        )}
      </div>
      <span className="w-sr-only" role="status">
        {active ? label : ''}
      </span>
    </>
  );
}
