import { describe, expect, it } from 'vitest';

import { parseTranslation } from '@/lib/translate';

describe('parseTranslation', () => {
  const valid = {
    title: 'A title',
    description: 'A description long enough.',
    body: '## Heading\n\nText.',
    tags: ['ai', '#security', 'ai'],
  };

  it('reads the JSON object even with text around it', () => {
    const result = parseTranslation(`Here you go:\n${JSON.stringify(valid)}\nDone.`);
    expect(result).toEqual({ ...valid, body: '## Heading\n\nText.\n', tags: ['ai', 'security'] });
  });

  it('trims fields to the post limits', () => {
    const result = parseTranslation(
      JSON.stringify({ ...valid, title: 'x'.repeat(200), description: 'y'.repeat(400), tags: Array.from({ length: 12 }, (_, i) => `t${i}`) }),
    );
    expect(result.title).toHaveLength(160);
    expect(result.description).toHaveLength(300);
    expect(result.tags).toHaveLength(8);
  });

  it('rejects an answer without JSON or with missing fields', () => {
    expect(() => parseTranslation('sorry, I cannot')).toThrow(/JSON/);
    expect(() => parseTranslation(JSON.stringify({ ...valid, body: '' }))).toThrow(/incompleta/);
    expect(() => parseTranslation(JSON.stringify({ ...valid, title: 'ab' }))).toThrow(/incompleta/);
  });
});
