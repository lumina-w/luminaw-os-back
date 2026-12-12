import { isLocale, type Locale } from '@/i18n/config';
import { fmt } from '@/i18n/format';
import { messages } from '@/i18n/messages';
import { isCategoryId } from '@/lib/categories';
import type { CurrentUser } from '@/lib/session';

/**
 * Qué hace el botón del editor:
 * - draft: guarda sin publicar ni enviar.
 * - submit: envía a revisión (pending). Lo que usan todas las cuentas que no
 *   son admin, también al editar un post ya publicado.
 * - publish: solo admin; publica directo (la admin es quien aprueba).
 */
export type WriteAction = 'draft' | 'submit' | 'publish';

export type PostInput = {
  /** Idioma en que está escrito el post; la otra versión se traduce sola al publicarse. */
  lang: Locale;
  title: string;
  description: string;
  body: string;
  category: string;
  tags: string[];
  cover: string | null;
  /** Banner para la versión en el otro idioma; sin él, la traducción usa `cover`. */
  coverTranslated: string | null;
  /** La portada lleva texto: al enviar o publicar se exige también la del otro idioma. */
  coverHasText: boolean;
};

/** Textos de error de la validación (`editor.errors`); por defecto en español. */
export type PostInputErrors = (typeof messages)['es']['editor']['errors'];

const LIMITS = { title: 160, description: 300, body: 100_000, tags: 8, tag: 30, cover: 500 };

function str(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

/**
 * Valida y normaliza el cuerpo que manda el editor. Es pura: los mensajes de
 * error salen de `errors` (`messages[locale].editor.errors`), que el llamador
 * elige según el idioma del request.
 */
export function parsePostInput(
  raw: Record<string, unknown>,
  fallbackLang: Locale = 'es',
  errors: PostInputErrors = messages.es.editor.errors,
  action: WriteAction = 'draft',
): { data?: PostInput; error?: string } {
  const lang = isLocale(raw.lang) ? raw.lang : fallbackLang;
  const title = str(raw.title);
  const description = str(raw.description);
  const body = typeof raw.body === 'string' ? raw.body.replace(/\r\n/g, '\n') : '';
  const category = str(raw.category);
  const cover = str(raw.cover);
  const coverTranslated = str(raw.coverTranslated);
  const coverHasText = raw.coverHasText === true;
  const tags = Array.isArray(raw.tags)
    ? [...new Set(raw.tags.map(str).filter(Boolean).map((t) => t.replace(/^#/, '').slice(0, LIMITS.tag)))].slice(
        0,
        LIMITS.tags,
      )
    : [];

  if (title.length < 3) return { error: errors.titleShort };
  if (title.length > LIMITS.title) return { error: fmt(errors.titleLong, { max: LIMITS.title }) };
  if (description.length < 10) return { error: errors.descriptionShort };
  if (description.length > LIMITS.description) {
    return { error: fmt(errors.descriptionLong, { max: LIMITS.description }) };
  }
  if (!body.trim()) return { error: errors.bodyEmpty };
  if (body.length > LIMITS.body) return { error: errors.bodyLong };
  if (!isCategoryId(category)) return { error: errors.categoryInvalid };
  for (const value of [cover, coverTranslated]) {
    if (value && (value.length > LIMITS.cover || !/^(https:\/\/|\/(?!\/))/.test(value))) {
      return { error: errors.coverInvalid };
    }
  }

  // Un borrador puede quedar incompleto; al enviarlo o publicarlo, una portada con texto necesita su versión en el otro idioma.
  if (coverHasText && action !== 'draft' && (!cover || !coverTranslated)) {
    return { error: errors.coverNeedsBoth };
  }

  return { data: { lang, title, description, body, category, tags, cover: cover || null, coverTranslated: coverTranslated || null, coverHasText } };
}

export function parseAction(value: unknown, user: CurrentUser): WriteAction | null {
  if (value === 'draft' || value === 'submit') return value;
  if (value === 'publish' && user.isAdmin) return 'publish';
  return null;
}
