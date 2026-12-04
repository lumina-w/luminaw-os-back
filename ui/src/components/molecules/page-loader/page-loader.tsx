import { cn } from '@/lib/cn';

export type PageLoaderTone = 'brand' | 'canvas';

export interface PageLoaderProps {
  /** Shown while true; it fades out when it turns false. */
  active: boolean;
  /** Brand mark URL (`@lumina-w/w-ui/brands/<brand>/icon-192.png`). */
  mark: string;
  /** @deprecated The loader now always follows the current theme. */
  tone?: PageLoaderTone;
  /** Draws the loading bar under the mark; enabled by default. */
  progress?: boolean;
  /** Announced while active ("Loading page", "Cargando"). */
  label?: string;
  className?: string;
}

/**
 * Full-screen cover for the first load and for navigation between pages: the mark breathes
 * and the loading bar fills.
 * Render it once at the top of the body and drive
 * `active` with `pageLoaderTiming` and `internalNavigation`.
 */
export function PageLoader({
  active,
  mark,
  progress = true,
  label = 'Loading page',
  className,
}: PageLoaderProps) {
  return (
    <>
      <div
        aria-hidden="true"
        className={cn('w-page-loader', className)}
        data-active={active || undefined}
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
