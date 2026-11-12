/** RSS 2.0 del blog, armado como texto para poder probarlo sin Next ni base de datos. */

export type FeedItem = {
  title: string;
  url: string;
  description: string;
  category: string;
  author: string;
  date: Date | string;
};

export type FeedChannel = {
  title: string;
  link: string;
  description: string;
  /** Idioma BCP 47 (`es-CO`, `en`). */
  language: string;
  selfUrl: string;
  copyright: string;
  imageUrl: string;
  items: FeedItem[];
};

// Caracteres de control que XML 1.0 no admite (todos menos tab, salto de línea y retorno).
const INVALID_XML = /[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]/g;

export function xmlEscape(value: string): string {
  return value
    .replace(INVALID_XML, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function buildFeed(channel: FeedChannel): string {
  const dates = channel.items.map((i) => new Date(i.date).getTime()).filter((n) => Number.isFinite(n));
  const lastBuild = new Date(dates.length > 0 ? Math.max(...dates) : 0);
  const items = channel.items
    .map(
      (i) => `    <item>
      <title>${xmlEscape(i.title)}</title>
      <link>${xmlEscape(i.url)}</link>
      <guid isPermaLink="true">${xmlEscape(i.url)}</guid>
      <description>${xmlEscape(i.description)}</description>
      <category>${xmlEscape(i.category)}</category>
      <dc:creator>${xmlEscape(i.author)}</dc:creator>
      <pubDate>${new Date(i.date).toUTCString()}</pubDate>
    </item>`,
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${xmlEscape(channel.title)}</title>
    <link>${xmlEscape(channel.link)}</link>
    <description>${xmlEscape(channel.description)}</description>
    <language>${xmlEscape(channel.language)}</language>
    <copyright>${xmlEscape(channel.copyright)}</copyright>
    <lastBuildDate>${lastBuild.toUTCString()}</lastBuildDate>
    <ttl>60</ttl>
    <image>
      <url>${xmlEscape(channel.imageUrl)}</url>
      <title>${xmlEscape(channel.title)}</title>
      <link>${xmlEscape(channel.link)}</link>
    </image>
    <atom:link href="${xmlEscape(channel.selfUrl)}" rel="self" type="application/rss+xml" />
${items}
  </channel>
</rss>`;
}
