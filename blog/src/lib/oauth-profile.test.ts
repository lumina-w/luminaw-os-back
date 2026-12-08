import { describe, expect, it } from 'vitest';

import { githubProfileUrl, withLinkIfEmpty } from '@/lib/oauth-profile';

describe('githubProfileUrl', () => {
  it('builds the URL from the login', () => {
    expect(githubProfileUrl({ login: 'wavival' })).toBe('https://github.com/wavival');
    expect(githubProfileUrl({ login: 'a-b-1' })).toBe('https://github.com/a-b-1');
  });

  it('rejects anything that is not a valid login', () => {
    for (const login of ['', '-a', 'a-', 'a/b', 'a b', '../x', 'a'.repeat(40), 42, undefined, null]) {  // allow-parent-path: test input
      expect(githubProfileUrl({ login })).toBeNull();
    }
    expect(githubProfileUrl(undefined)).toBeNull();
  });
});

describe('withLinkIfEmpty', () => {
  it('fills a missing link and keeps the others', () => {
    expect(withLinkIfEmpty({ x: 'https://x.com/a' }, 'github', 'https://github.com/a')).toEqual({
      x: 'https://x.com/a',
      github: 'https://github.com/a',
    });
    expect(withLinkIfEmpty(null, 'github', 'https://github.com/a')).toEqual({ github: 'https://github.com/a' });
  });

  it('does not overwrite an existing link', () => {
    expect(withLinkIfEmpty({ github: 'https://github.com/mine' }, 'github', 'https://github.com/a')).toBeNull();
  });
});
