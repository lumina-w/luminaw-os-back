import { afterEach, describe, expect, it } from 'vitest';

import { describeModerationReason, moderateComment } from '@/lib/moderation';
import { messages } from '@/i18n/messages';

afterEach(() => {
  delete process.env.MODERATION_BLOCKED_TERMS;
  delete process.env.MODERATION_MAX_LINKS;
});

describe('moderateComment', () => {
  it('publishes ordinary comments', () => {
    expect(moderateComment('Una explicación muy útil.')).toEqual({ status: 'published', reason: null });
  });

  it('holds comments containing a blocked term', () => {
    process.env.MODERATION_BLOCKED_TERMS = 'casino';
    expect(moderateComment('Visita nuestro casino')).toEqual({ status: 'pending', reason: 'blocked_term:casino' });
  });

  it('matches whole words only', () => {
    // Por defecto se bloquea "spam" y "scam".
    expect(moderateComment('Esto es spam')).toEqual({ status: 'pending', reason: 'blocked_term:spam' });
    expect(moderateComment('Sirve como antispam y para espamos')).toEqual({ status: 'published', reason: null });
    expect(moderateComment('SPAM!')).toEqual({ status: 'pending', reason: 'blocked_term:spam' });
  });

  it('treats blocked terms as literal text, not as a pattern', () => {
    process.env.MODERATION_BLOCKED_TERMS = 'a.b,(x';
    expect(moderateComment('axb')).toEqual({ status: 'published', reason: null });
    expect(moderateComment('mira a.b aquí')).toEqual({ status: 'pending', reason: 'blocked_term:a.b' });
    expect(() => moderateComment('sin problema')).not.toThrow();
  });

  it('holds comments with too many links', () => {
    process.env.MODERATION_MAX_LINKS = '1';
    expect(moderateComment('https://one.test https://two.test')).toEqual({ status: 'pending', reason: 'too_many_links' });
    expect(moderateComment('solo https://one.test')).toEqual({ status: 'published', reason: null });
  });

  it('allows two links by default', () => {
    expect(moderateComment('https://a.test y http://b.test')).toEqual({ status: 'published', reason: null });
    expect(moderateComment('https://a.test http://b.test https://c.test').status).toBe('pending');
  });
});

describe('moderation in both languages', () => {
  it('blocks the default terms in English and Spanish', () => {
    expect(moderateComment('This is a scam').reason).toBe('blocked_term:scam');
    expect(moderateComment('Es una estafa').reason).toBe('blocked_term:estafa');
  });

  it('describes the reason in the language of the admin', () => {
    const es = messages.es.admin.comments;
    const en = messages.en.admin.comments;
    expect(describeModerationReason('blocked_term:spam', es)).toBe('Término bloqueado: spam');
    expect(describeModerationReason('blocked_term:spam', en)).toBe('Blocked term: spam');
    expect(describeModerationReason('too_many_links', en)).toBe('Too many links');
    expect(describeModerationReason('Demasiados enlaces', en)).toBe('Demasiados enlaces');
  });
});
