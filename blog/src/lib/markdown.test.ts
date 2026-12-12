import { describe, expect, it } from 'vitest';

import { extractToc, headingId, stripInline } from '@/lib/markdown';

describe('stripInline', () => {
  it('removes inline Markdown from a heading', () => {
    expect(stripInline('**Hola** `código` [enlace](https://x.test)')).toBe('Hola código enlace');
  });
});

describe('headingId', () => {
  it('slugifies with accents', () => {
    expect(headingId('Fase 1: Exploración.')).toBe('fase-1-exploracion');
  });

  it('never returns an empty id', () => {
    expect(headingId('???')).toBe('seccion');
  });
});

describe('extractToc', () => {
  it('lists h2 and h3 in order', () => {
    const toc = extractToc('# Título\n\n## Uno\n\ntexto\n\n### Uno punto uno\n\n## Dos\n\n#### No entra');
    expect(toc).toEqual([
      { id: 'uno', text: 'Uno', level: 2 },
      { id: 'uno-punto-uno', text: 'Uno punto uno', level: 3 },
      { id: 'dos', text: 'Dos', level: 2 },
    ]);
  });

  it('gives repeated headings unique ids', () => {
    const ids = extractToc('## Paso\n\n## Paso\n\n## Paso').map((t) => t.id);
    expect(ids).toEqual(['paso', 'paso-2', 'paso-3']);
  });

  it('ignores headings inside code blocks', () => {
    const toc = extractToc('## Real\n\n```bash\n## esto es un comentario\n```\n\n~~~\n## otro\n~~~\n\n## Otro real');
    expect(toc.map((t) => t.text)).toEqual(['Real', 'Otro real']);
  });
});
