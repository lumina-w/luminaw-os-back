import { describe, expect, it } from 'vitest';

import { buildFeed, xmlEscape } from '@/lib/feed';

const channel = {
  title: 'Blog & Co',
  link: 'https://blog.example/',
  description: 'desc',
  language: 'es-CO',
  selfUrl: 'https://blog.example/feed.xml',
  copyright: '© 2026',
  imageUrl: 'https://blog.example/logo.png',
  items: [
    {
      title: 'A <b>"post"</b>',
      url: 'https://blog.example/articulos/a?x=1&y=2',
      description: 'Resumen',
      category: 'IA',
      author: 'Ana',
      date: '2026-02-03T10:00:00.000Z',
    },
    { title: 'B', url: 'https://blog.example/articulos/b', description: 'x', category: 'IA', author: 'Ana', date: '2026-03-01T00:00:00.000Z' },
  ],
};

describe('xmlEscape', () => {
  it('escapa los cinco caracteres y quita controles inválidos', () => {
    expect(xmlEscape(`<a href="x">'&'</a>`)).toBe('&lt;a href=&quot;x&quot;&gt;&apos;&amp;&apos;&lt;/a&gt;');
    expect(xmlEscape('a\u0000b\u0008c')).toBe('abc');
  });
});

describe('buildFeed', () => {
  const xml = buildFeed(channel);
  it('es RSS 2.0 con atom:link self y el idioma del canal', () => {
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
    expect(xml).toContain('<rss version="2.0"');
    expect(xml).toContain('<atom:link href="https://blog.example/feed.xml" rel="self" type="application/rss+xml" />');
    expect(xml).toContain('<language>es-CO</language>');
  });
  it('escapa el contenido de usuario', () => {
    expect(xml).toContain('<title>A &lt;b&gt;&quot;post&quot;&lt;/b&gt;</title>');
    expect(xml).toContain('?x=1&amp;y=2');
    expect(xml).not.toContain('<b>');
  });
  it('lastBuildDate es la del post más reciente y cada item tiene guid y pubDate', () => {
    expect(xml).toContain(`<lastBuildDate>${new Date('2026-03-01T00:00:00.000Z').toUTCString()}</lastBuildDate>`);
    expect(xml.match(/<guid isPermaLink="true">/g)).toHaveLength(2);
    expect(xml.match(/<pubDate>/g)).toHaveLength(2);
  });
  it('un feed sin posts sigue siendo válido', () => {
    expect(buildFeed({ ...channel, items: [] })).toContain('</channel>');
  });
});
