/**
 * Timings shared by the page loaders of every product: wait `showDelay` before showing it (a
 * fast navigation never flashes), keep it at least `minimum` once shown, and hide it after
 * `maxVisible` if the route never changes.
 */
export const pageLoaderTiming = { showDelay: 150, minimum: 400, maxVisible: 6000 } as const;

/**
 * Returns the destination of a click that starts a navigation to another page of this site,
 * or null: modified clicks, new tabs, downloads, other origins and same-page anchors do not
 * show the page loader.
 */
export function internalNavigation(
  event: Pick<
    MouseEvent,
    'defaultPrevented' | 'button' | 'metaKey' | 'ctrlKey' | 'shiftKey' | 'altKey' | 'target'
  >,
  location: Pick<Location, 'href'> = window.location,
): URL | null {
  if (
    event.defaultPrevented ||
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey
  ) {
    return null;
  }
  const link = event.target instanceof Element ? event.target.closest('a[href]') : null;
  if (!(link instanceof HTMLAnchorElement)) return null;
  if ((link.target && link.target !== '_self') || link.hasAttribute('download')) return null;
  const current = new URL(location.href);
  const destination = new URL(link.getAttribute('href')!, current);
  if (destination.origin !== current.origin) return null;
  if (destination.pathname === current.pathname && destination.search === current.search) {
    return null;
  }
  return destination;
}
