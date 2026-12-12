import { describe, expect, it } from 'vitest';

import { isOwnAvatarUrl, STORAGE_BUCKET } from '@/lib/storage';

const SUPABASE = 'https://abc.supabase.co';
const uuid = '123e4567-e89b-42d3-a456-426614174000';
const own = (user: string, file = `${uuid}.png`) =>
  `${SUPABASE}/storage/v1/object/public/${STORAGE_BUCKET}/${user}/avatar/${file}`;

describe('isOwnAvatarUrl', () => {
  it('accepts an avatar the user uploaded', () => {
    expect(isOwnAvatarUrl(own('u1'), 'u1', SUPABASE)).toBe(true);
    expect(isOwnAvatarUrl(own('u1', `${uuid}.webp`), 'u1', SUPABASE)).toBe(true);
  });

  it('rejects other users, other kinds, other hosts and traversal', () => {
    expect(isOwnAvatarUrl(own('u2'), 'u1', SUPABASE)).toBe(false);
    expect(isOwnAvatarUrl(own('u1').replace('/avatar/', '/cover/'), 'u1', SUPABASE)).toBe(false);
    expect(isOwnAvatarUrl(own('u1').replace('abc.supabase.co', 'evil.com'), 'u1', SUPABASE)).toBe(false);
    expect(isOwnAvatarUrl(own('u1').replace('https:', 'http:'), 'u1', SUPABASE)).toBe(false);
    expect(isOwnAvatarUrl(own('u1', `../u2/avatar/${uuid}.png`), 'u1', SUPABASE)).toBe(false);  // allow-parent-path: test input
    expect(isOwnAvatarUrl(own('u1', `${uuid}.svg`), 'u1', SUPABASE)).toBe(false);
    expect(isOwnAvatarUrl(`${own('u1')}?x=1`, 'u1', SUPABASE)).toBe(false);
    expect(isOwnAvatarUrl('https://example.com/a.png', 'u1', SUPABASE)).toBe(false);
    expect(isOwnAvatarUrl('not a url', 'u1', SUPABASE)).toBe(false);
  });

  it('rejects everything when storage is not configured', () => {
    expect(isOwnAvatarUrl(own('u1'), 'u1', '')).toBe(false);
  });
});
