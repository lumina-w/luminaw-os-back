import { slugify } from '@/lib/utils';

export type TocItem = { id: string; text: string; level: 2 | 3 };

/** Texto plano de un encabezado Markdown: sin énfasis, código ni links. */
export function stripInline(text: string): string {
  return text
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/(\*\*|__)(.*?)\1/g, '$2')
    .replace(/(\*|_)(.*?)\1/g, '$2')
    .replace(/\\([\\`*_{}[\]()#+\-.!])/g, '$1')
    .trim();
}

export function headingId(text: string): string {
  return slugify(text) || 'seccion';
}

/**
 * Encabezados h2/h3 del cuerpo, en orden, con ids únicos. Se ignoran los que
 * están dentro de bloques de código.
 */
export function extractToc(markdown: string): TocItem[] {
  const items: TocItem[] = [];
  const used = new Map<string, number>();
  let fence: string | null = null;

  for (const line of markdown.split('\n')) {
    const fenceMatch = line.match(/^\s{0,3}(`{3,}|~{3,})/);
    if (fenceMatch) {
      if (!fence) fence = fenceMatch[1][0];
      else if (fenceMatch[1][0] === fence) fence = null;
      continue;
    }
    if (fence) continue;

    const match = line.match(/^(#{2,3})\s+(.+?)\s*#*\s*$/);
    if (!match) continue;
    const text = stripInline(match[2]);
    const base = headingId(text);
    const count = used.get(base) ?? 0;
    used.set(base, count + 1);
    items.push({ id: count ? `${base}-${count + 1}` : base, text, level: match[1].length as 2 | 3 });
  }
  return items;
}
