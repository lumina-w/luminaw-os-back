import { fmt } from '@/i18n/format';

/**
 * `reason` es un código (`blocked_term:<término>` o `too_many_links`), no un texto:
 * la admin lo ve en su idioma con `describeModerationReason`. Los motivos
 * guardados antes de los idiomas son texto en español y se muestran tal cual.
 */
export type ModerationResult = { status: 'published' | 'pending'; reason: string | null };

export function describeModerationReason(
  reason: string,
  texts: { reasonBlockedTerm: string; reasonTooManyLinks: string },
): string {
  if (reason === 'too_many_links') return texts.reasonTooManyLinks;
  if (reason.startsWith('blocked_term:')) return fmt(texts.reasonBlockedTerm, { term: reason.slice('blocked_term:'.length) });
  return reason;
}

// Los términos aplican a comentarios en cualquier idioma: la lista por defecto trae los dos.
const DEFAULT_BLOCKED_TERMS = 'spam,scam,estafa';
const DEFAULT_MAX_LINKS = 2;

function blockedTerms(): string[] {
  return (process.env.MODERATION_BLOCKED_TERMS ?? DEFAULT_BLOCKED_TERMS)
    .split(',')
    .map((term) => term.trim().toLowerCase())
    .filter(Boolean);
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Moderación automática de un comentario: lo retiene (`pending`) para que la
 * admin lo revise si trae un término bloqueado o demasiados enlaces. Retener no
 * es borrar: nada se descarta sin que la admin lo rechace.
 *
 * Los términos se buscan como palabra completa: "spam" retiene "esto es spam"
 * pero no "antispam" ni "espamos". Configurable con `MODERATION_BLOCKED_TERMS`
 * (separados por coma) y `MODERATION_MAX_LINKS`.
 */
export function moderateComment(body: string): ModerationResult {
  for (const term of blockedTerms()) {
    const wholeWord = new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegExp(term)}(?![\\p{L}\\p{N}])`, 'iu');
    if (wholeWord.test(body)) return { status: 'pending', reason: `blocked_term:${term}` };
  }

  const linkCount = (body.match(/https?:\/\//gi) ?? []).length;
  const configured = Number(process.env.MODERATION_MAX_LINKS);
  const maxLinks = Number.isFinite(configured) && process.env.MODERATION_MAX_LINKS ? configured : DEFAULT_MAX_LINKS;
  if (linkCount > maxLinks) return { status: 'pending', reason: 'too_many_links' };

  return { status: 'published', reason: null };
}
