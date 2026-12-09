import type { ReactNode } from 'react';

/*
 * Every story renders the component on a light and on a dark surface side by side, because the
 * products mix both in one page (dark nav, footer and CTA bands). Labels name the state on
 * display; hover and focus are live.
 */
export function Modes({ children, stacked = false }: { children: ReactNode; stacked?: boolean }) {
  return (
    <div className={stacked ? 'grid gap-4' : 'grid gap-4 lg:grid-cols-2'}>
      {(['light', 'dark'] as const).map((surface) => (
        <section
          aria-label={`${surface} surface`}
          className="grid content-start gap-6 border border-border bg-canvas p-6 text-fg"
          data-surface={surface}
          key={surface}
        >
          <p className="text-label-sm uppercase text-fg-muted">{surface} surface</p>
          {children}
        </section>
      ))}
    </div>
  );
}

export function Usage({
  title,
  use,
  children,
}: {
  title: string;
  use: string;
  children: ReactNode;
}) {
  return (
    <div className="grid gap-3">
      <div>
        <p className="text-label-md uppercase text-fg">{title}</p>
        <p className="text-caption text-fg-muted">{use}</p>
      </div>
      <div className="flex flex-wrap items-center gap-4">{children}</div>
    </div>
  );
}

/** Each screen on a light and a dark surface, centred as a product page would place it. */
export function CenteredModes({ children }: { children: () => ReactNode }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)]">
      {(['light', 'dark'] as const).map((surface) => (
        <section
          key={surface}
          aria-label={`${surface} surface`}
          data-surface={surface}
          className="grid min-h-[40rem] grid-cols-[minmax(0,1fr)] place-items-center bg-canvas p-6"
        >
          {children()}
        </section>
      ))}
    </div>
  );
}
