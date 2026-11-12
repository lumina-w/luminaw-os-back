import { describe, expect, it } from 'vitest';

import { COVER_KINDS, COVER_PALETTES, coverFor } from '@/lib/cover';

describe('coverFor', () => {
  it('is deterministic for the same post', () => {
    expect(coverFor('mi-post', 'ia')).toEqual(coverFor('mi-post', 'ia'));
  });

  it('always returns a known kind and palette', () => {
    for (const slug of ['a', 'b', 'c', 'hola-mundo', 'terracore']) {
      for (const category of ['ia', 'producto', 'diseno', 'desarrollo', 'seguridad', 'otra']) {
        const cover = coverFor(slug, category);
        expect(COVER_KINDS).toContain(cover.kind);
        expect(COVER_PALETTES).toContain(cover.palette);
      }
    }
  });

  it('uses security art for security posts and the W mark for the featured one', () => {
    expect(['lock', 'key', 'shield']).toContain(coverFor('x', 'seguridad').kind);
    expect(coverFor('x', 'ia', true)).toEqual({ kind: 'geometric-w', palette: 'dark' });
  });
});
