import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { LOCALES } from '@/i18n/config';
import { CATEGORY_IDS } from '@/lib/categories';

import * as postFile from '../../prisma/post-file.mjs'; // allow-parent-path: the module lives in prisma/, outside the @/ alias

const { changesFor, localAssets, parsePostFile, splitFrontmatter, validatePostSet } = postFile;

const ROOT = process.cwd();
const POSTS_DIR = path.join(ROOT, 'content', 'posts');

const VALID = `---
title: "Un módulo financiero para la finca"
date: 2026-10-05
description: "Cómo integramos finanzas con el resto de los módulos de TerraCore."
category: "producto"
tags: [terracore, finanzas]
cover: "/images/posts/modulo-financiero/cover.webp"
---

## Contexto

Texto del post.

![Dashboard](/images/posts/modulo-financiero/dashboard.webp)
`;

function parsed(source: string, filename: string, lang = 'es') {
  const result = parsePostFile(source, filename, lang);
  if (!result.post) throw new Error(`no parseó: ${result.errors?.join(', ')}`);
  return result.post;
}

function errorsOf(source: string, filename: string, lang = 'es') {
  return parsePostFile(source, filename, lang).errors;
}

describe('parsePostFile', () => {
  it('lee un post válido', () => {
    const post = parsed(VALID, 'modulo-financiero.md');
    expect(post).toMatchObject({
      lang: 'es',
      slug: 'modulo-financiero',
      title: 'Un módulo financiero para la finca',
      category: 'producto',
      tags: ['terracore', 'finanzas'],
      cover: '/images/posts/modulo-financiero/cover.webp',
      featured: undefined,
      translationOf: null,
      replaces: null,
    });
    expect(post.publishedAt.toISOString()).toBe('2026-10-05T17:00:00.000Z');
  });

  it('respeta una fecha con hora y zona', () => {
    const source = VALID.replace('date: 2026-10-05', 'date: 2026-10-05T09:30:00-05:00');
    expect(parsed(source, 'a-b.md').publishedAt.toISOString()).toBe('2026-10-05T14:30:00.000Z');
  });

  it('acepta tags separados por coma sin corchetes y quita duplicados y #', () => {
    const source = VALID.replace('tags: [terracore, finanzas]', 'tags: #ia, ia, seguridad');
    expect(parsed(source, 'a-b.md').tags).toEqual(['ia', 'seguridad']);
  });

  it('lee translationOf y replaces', () => {
    const source = VALID.replace('tags:', 'translationOf: modulo-financiero\nreplaces: old-slug\ntags:');
    expect(parsed(source, 'financial-module.md', 'en')).toMatchObject({
      lang: 'en',
      translationOf: 'modulo-financiero',
      replaces: 'old-slug',
    });
  });

  it('rechaza frontmatter ausente, categoría, fecha, portada, idioma y slug inválidos', () => {
    expect(errorsOf('sin frontmatter', 'a.md')).toHaveLength(1);
    expect(errorsOf(VALID.replace('"producto"', '"otra"'), 'a.md')).toEqual([expect.stringContaining('category')]);
    expect(errorsOf(VALID.replace('2026-10-05', '05/10/2026'), 'a.md')).toEqual([expect.stringContaining('date')]);
    expect(errorsOf(VALID.replace('"/images/posts/modulo-financiero/cover.webp"', '"//x.com/a.png"'), 'a.md')).toEqual([
      expect.stringContaining('cover'),
    ]);
    expect(errorsOf(VALID, 'Mi Post.md')).toEqual([expect.stringContaining('slug')]);
    expect(errorsOf(VALID, 'a.md', 'fr')).toEqual([expect.stringContaining('idioma')]);
  });

  it('rechaza un post sin contenido', () => {
    const empty = VALID.slice(0, VALID.indexOf('\n---\n') + 5);
    expect(errorsOf(empty, 'a.md')).toEqual([expect.stringContaining('contenido')]);
  });
});

describe('validatePostSet', () => {
  const original = parsed(VALID, 'modulo-financiero.md');
  const translation = parsed(VALID.replace('tags:', 'translationOf: modulo-financiero\ntags:'), 'financial-module.md', 'en');

  it('acepta un original con su traducción', () => {
    expect(validatePostSet([original, translation])).toEqual([]);
  });

  it('exige el banner en los dos idiomas o en ninguno', () => {
    const noCover = { ...translation, cover: null };
    expect(validatePostSet([original, noCover])).toEqual([expect.stringContaining('portada')]);
    expect(validatePostSet([{ ...original, cover: null }, noCover])).toEqual([]);
    expect(validatePostSet([original, { ...translation, cover: '/images/posts/modulo-financiero/cover-en.webp' }])).toEqual([]);
  });

  it('rechaza una traducción sin original o con dos traducciones al mismo idioma', () => {
    expect(validatePostSet([translation])).toEqual([expect.stringContaining('no existe')]);
    const second = { ...translation, slug: 'other-slug' };
    expect(validatePostSet([original, translation, second])).toEqual([expect.stringContaining('otra traducción')]);
  });
});

describe('localAssets', () => {
  it('encuentra portada, imágenes Markdown y etiquetas HTML con ruta local', () => {
    const post = parsed(
      VALID + '\n<video src="/videos/demo.mp4" controls></video>\n![Externa](https://example.com/a.png)\n',
      'a-b.md',
    );
    expect(localAssets(post).sort()).toEqual([
      '/images/posts/modulo-financiero/cover.webp',
      '/images/posts/modulo-financiero/dashboard.webp',
      '/videos/demo.mp4',
    ]);
  });
});

describe('changesFor', () => {
  const post = parsed(VALID, 'modulo-financiero.md');
  const existing = {
    slug: post.slug,
    title: post.title,
    description: post.description,
    body: post.body,
    category: post.category,
    cover: post.cover,
    tags: [...post.tags],
    featured: false,
    status: 'published',
    publishedAt: post.publishedAt,
    translationOfId: null,
  };

  it('devuelve null si coincide', () => {
    expect(changesFor(existing, post)).toBeNull();
  });

  it('el archivo manda: devuelve solo lo que difiere', () => {
    expect(changesFor({ ...existing, title: 'Editado en el blog', tags: ['x'] }, post)).toEqual({
      title: post.title,
      tags: post.tags,
    });
  });

  it('renombra el slug de una fila anterior', () => {
    expect(changesFor({ ...existing, slug: 'old-slug' }, post)).toEqual({ slug: post.slug });
  });

  it('vuelve a publicar un post que no está publicado y corrige la fecha', () => {
    expect(changesFor({ ...existing, status: 'draft', publishedAt: new Date('2026-01-01') }, post)).toEqual({
      status: 'published',
      publishedAt: post.publishedAt,
    });
  });

  it('no toca el destacado si el archivo no lo define', () => {
    expect(changesFor({ ...existing, featured: true }, post)).toBeNull();
    expect(changesFor({ ...existing, featured: true }, { ...post, featured: false })).toEqual({ featured: false });
  });

  it('enlaza la traducción con su original', () => {
    expect(changesFor(existing, post, 'original-id')).toEqual({ translationOfId: 'original-id' });
    expect(changesFor({ ...existing, translationOfId: 'original-id' }, post, 'original-id')).toBeNull();
  });
});

describe('splitFrontmatter', () => {
  it('normaliza saltos de línea de Windows', () => {
    expect(splitFrontmatter('---\r\ntitle: "x"\r\n---\r\nhola\r\n')).toEqual({ data: { title: 'x' }, body: 'hola\n' });
  });
});

describe('constantes', () => {
  it('las categorías y los idiomas del importador coinciden con los del blog', () => {
    expect(postFile.CATEGORY_IDS).toEqual(CATEGORY_IDS);
    expect(postFile.LANGS).toEqual([...LOCALES]);
  });
});

// Valida los posts reales del repo: un PR con un archivo inválido o una
// imagen que falta falla en CI y no llega a producción.
describe('content/posts', () => {
  const all = LOCALES.flatMap((lang) => {
    const dir = path.join(POSTS_DIR, lang);
    return existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.md')).map((file) => ({ lang, file })) : [];
  });

  it('cada archivo es válido, sus imágenes existen y las traducciones apuntan a un original', () => {
    const posts = [];
    for (const { lang, file } of all) {
      const result = parsePostFile(readFileSync(path.join(POSTS_DIR, lang, file), 'utf8'), file, lang);
      expect(result.errors, `${lang}/${file}`).toBeUndefined();
      const post = result.post!;
      posts.push(post);
      for (const asset of localAssets(post)) {
        expect(existsSync(path.join(ROOT, 'public', asset)), `${lang}/${file}: falta public${asset}`).toBe(true);
      }
    }
    expect(validatePostSet(posts)).toEqual([]);
  });
});
