import { Fragment, type ReactNode } from 'react';

import Link from '@/i18n/client';
import { getT } from '@/i18n/server';
import type { LegalDoc } from '@/i18n/messages/es/legal';
import { SITE } from '@/lib/site';

const VARS: Record<string, string> = {
  brand: SITE.brand,
  email: SITE.email,
  location: SITE.location,
  city: SITE.location.split(',')[0],
  whatsapp: SITE.whatsapp,
};

const INLINE = /\*\*(.+?)\*\*|\[([^\]]+)\]\(([^)]+)\)/g;

/** Texto con `**negrita**`, `[enlace](destino)` y marcadores `{brand}`... (ver messages/es/legal.ts). */
function Rich({ text }: { text: string }) {
  const source = text.replace(/\{(\w+)\}/g, (match, key: string) => VARS[key] ?? match);
  const nodes: ReactNode[] = [];
  let last = 0;
  let key = 0;
  for (const m of source.matchAll(INLINE)) {
    if (m.index > last) nodes.push(source.slice(last, m.index));
    if (m[1] !== undefined) {
      nodes.push(<strong key={key++}>{m[1]}</strong>);
    } else {
      const href = m[3];
      nodes.push(
        href.startsWith('/') ? (
          <Link key={key++} href={href}>
            {m[2]}
          </Link>
        ) : (
          <a key={key++} href={href}>
            {m[2]}
          </a>
        ),
      );
    }
    last = m.index + m[0].length;
  }
  if (last < source.length) nodes.push(source.slice(last));
  return <>{nodes}</>;
}

/** Cuerpo de un documento legal: intro y secciones con su ancla. */
export function LegalBody({ doc }: { doc: LegalDoc }) {
  return (
    <>
      <p>
        <Rich text={doc.intro} />
      </p>
      {doc.sections.map((section) => (
        <Fragment key={section.id}>
          <h2 id={section.id}>{section.h}</h2>
          {section.blocks.map((block, i) =>
            'p' in block ? (
              <p key={i}>
                <Rich text={block.p} />
              </p>
            ) : (
              <ul key={i}>
                {block.ul.map((item) => (
                  <li key={item}>
                    <Rich text={item} />
                  </li>
                ))}
              </ul>
            ),
          )}
        </Fragment>
      ))}
    </>
  );
}

/** Estructura común de la política de privacidad y los términos. */
export async function LegalPage({ doc }: { doc: LegalDoc }) {
  const { t } = await getT();
  const { kicker, updatedLabel, updated } = t.legal;
  return (
    <>
      <section className="section-hero">
        <div className="container">
          <div className="section-hero__kicker">{kicker}</div>
          <h1 className="section-hero__h">
            {doc.title.before}
            <em>{doc.title.em}</em>
            {doc.title.after}
          </h1>
          <p className="section-hero__sub">
            {updatedLabel}: {updated}.
          </p>
        </div>
      </section>
      <section className="page-section">
        <div className="container container--narrow">
          <div className="prose prose--legal">
            <LegalBody doc={doc} />
          </div>
        </div>
      </section>
    </>
  );
}
