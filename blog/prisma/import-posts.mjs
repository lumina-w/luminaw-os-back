// Sincroniza con la base los posts de `content/posts/<idioma>/*.md` (ver
// docs/CONTENT.md). Corre en cada deploy de producción, después de
// `prisma migrate deploy`. El archivo es la fuente de verdad: crea los posts
// nuevos y actualiza los que cambiaron, por (idioma, slug). No borra posts
// cuyo archivo desaparezca.
//
// - Autor de los posts nuevos: el usuario de ADMIN_EMAIL; si todavía no existe
//   se crea sin contraseña (entra con Google/GitHub/LinkedIn, que se vincula
//   por correo, o con "Olvidé mi contraseña"). En una actualización no se toca
//   el autor, ni los likes, guardados o comentarios.
// - Una traducción (`translationOf` en el frontmatter) apunta al post original
//   del otro idioma; las interacciones viven en el original.
// - `replaces: <slug anterior>` renombra la fila existente en vez de crear otra
//   (así los 3 posts del sitio anterior conservan sus likes y comentarios).
//
// Uso: `node prisma/import-posts.mjs` (necesita DATABASE_URL y ADMIN_EMAIL).

import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { PrismaClient } from '@prisma/client';

import { changesFor, LANGS, parsePostFile, validatePostSet } from './post-file.mjs';

const POSTS_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'content', 'posts');

const ADMIN_PROFILE = {
  name: 'Valentina Ramírez',
  username: 'wavival',
  headline: 'Fundadora · Lúmina W',
  bio: 'Full Stack Developer colombiana con experiencia en Django, React y Next.js. Entrego aplicaciones reales: multiusuario, lógica de negocio compleja, integraciones y despliegue en producción.',
  links: { website: 'https://wavival.dev', github: 'https://github.com/wavival' },
};

async function readPosts() {
  const posts = [];
  const problems = [];
  for (const lang of LANGS) {
    let files;
    try {
      files = (await readdir(path.join(POSTS_DIR, lang))).filter((f) => f.endsWith('.md')).sort();
    } catch (error) {
      if (error.code === 'ENOENT') continue;
      throw error;
    }
    for (const file of files) {
      const { post, errors } = parsePostFile(await readFile(path.join(POSTS_DIR, lang, file), 'utf8'), file, lang);
      if (errors) problems.push(...errors.map((e) => `${lang}/${file}: ${e}`));
      else posts.push(post);
    }
  }
  problems.push(...validatePostSet(posts));
  if (problems.length > 0) throw new Error(`Posts inválidos:\n${problems.join('\n')}`);
  return posts;
}

async function findOrCreateAdmin(db, email) {
  const existing = await db.user.findUnique({ where: { email } });
  if (existing) return existing;

  let username = ADMIN_PROFILE.username;
  for (let i = 1; await db.user.findUnique({ where: { username } }); i++) {
    username = `${ADMIN_PROFILE.username}-${i}`;
  }
  return db.user.create({ data: { ...ADMIN_PROFILE, username, email, emailVerified: new Date() } });
}

async function main() {
  const posts = await readPosts();
  if (posts.length === 0) {
    console.log('import-posts: no hay posts en content/posts.');
    return;
  }

  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  if (!adminEmail) {
    console.log('import-posts: ADMIN_EMAIL no está definido, no se importa nada.');
    return;
  }

  const db = new PrismaClient();
  try {
    const author = await findOrCreateAdmin(db, adminEmail);

    // Los originales primero: una traducción necesita el id de su original.
    const ordered = [...posts.filter((p) => !p.translationOf), ...posts.filter((p) => p.translationOf)];
    const created = [];
    const updated = [];
    let unchanged = 0;

    for (const post of ordered) {
      let translationOfId = null;
      if (post.translationOf) {
        const otherLang = LANGS.find((l) => l !== post.lang);
        const original = await db.post.findUnique({
          where: { lang_slug: { lang: otherLang, slug: post.translationOf } },
          select: { id: true },
        });
        if (!original) throw new Error(`${post.lang}/${post.slug}: no se encontró el original ${otherLang}/${post.translationOf}`);
        translationOfId = original.id;
      }

      let existing = await db.post.findUnique({ where: { lang_slug: { lang: post.lang, slug: post.slug } } });
      if (!existing && post.replaces) {
        existing = await db.post.findUnique({ where: { lang_slug: { lang: post.lang, slug: post.replaces } } });
      }

      const label = `${post.lang}/${post.slug}`;
      if (!existing) {
        await db.post.create({
          data: {
            lang: post.lang,
            slug: post.slug,
            title: post.title,
            description: post.description,
            body: post.body,
            category: post.category,
            tags: post.tags,
            cover: post.cover,
            featured: post.featured ?? false,
            status: 'published',
            authorId: author.id,
            translationOfId,
            createdAt: post.publishedAt,
            submittedAt: post.publishedAt,
            reviewedAt: post.publishedAt,
            publishedAt: post.publishedAt,
          },
        });
        created.push(label);
        continue;
      }

      const data = changesFor(existing, post, translationOfId);
      if (data) {
        await db.post.update({ where: { id: existing.id }, data });
        updated.push(label);
      } else {
        unchanged++;
      }
    }

    console.log(
      `import-posts: ${created.length} creados${created.length ? ` (${created.join(', ')})` : ''}, ` +
        `${updated.length} actualizados${updated.length ? ` (${updated.join(', ')})` : ''}, ${unchanged} sin cambios.`,
    );
  } finally {
    await db.$disconnect();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
