/** Adds `noopener noreferrer` to links that open a new tab, keeping any rel already given. */
export function externalRel(target?: string, rel?: string): string | undefined {
  if (target !== '_blank') return rel;
  const values = new Set((rel ?? '').split(' ').filter(Boolean));
  values.add('noopener');
  values.add('noreferrer');
  return [...values].join(' ');
}
