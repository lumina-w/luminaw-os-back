import { describe, expect, it } from 'vitest';

import { detectImageType, MAX_IMAGE_BYTES, parseImageKind } from '@/lib/image-type';

const pad = (head: number[], length = 32) =>
  Uint8Array.from([...head, ...new Array(Math.max(0, length - head.length)).fill(0)]);

describe('detectImageType', () => {
  it('reconoce JPEG, PNG, GIF y WebP por su firma', () => {
    expect(detectImageType(pad([0xff, 0xd8, 0xff, 0xe0]))).toBe('jpeg');
    expect(detectImageType(pad([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe('png');
    expect(detectImageType(pad([0x47, 0x49, 0x46, 0x38, 0x39, 0x61]))).toBe('gif');
    expect(detectImageType(pad([0x47, 0x49, 0x46, 0x38, 0x37, 0x61]))).toBe('gif');
    const webp = pad([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]);
    expect(detectImageType(webp)).toBe('webp');
  });

  it('rechaza SVG, HTML y texto aunque se presenten como imagen', () => {
    const encode = (text: string) => new TextEncoder().encode(text.padEnd(32, ' '));
    expect(detectImageType(encode('<svg xmlns="http://www.w3.org/2000/svg"></svg>'))).toBeNull();
    expect(detectImageType(encode('<!doctype html><script>alert(1)</script>'))).toBeNull();
    expect(detectImageType(encode('GIF89 no es un gif'))).toBeNull();
  });

  it('rechaza RIFF que no es WebP y archivos demasiado cortos', () => {
    expect(detectImageType(pad([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x41, 0x56, 0x45]))).toBeNull();
    expect(detectImageType(new Uint8Array([0xff, 0xd8, 0xff]))).toBeNull();
    expect(detectImageType(new Uint8Array())).toBeNull();
  });
});

describe('parseImageKind y límites', () => {
  it('solo acepta los tipos conocidos', () => {
    expect(parseImageKind('cover')).toBe('cover');
    expect(parseImageKind('avatar')).toBe('avatar');
    expect(parseImageKind('inline')).toBe('inline');
    expect(parseImageKind('../etc')).toBeNull(); // allow-parent-path: test input
    expect(parseImageKind(undefined)).toBeNull();
  });

  it('los límites caben en el cuerpo máximo de una función de Vercel (4,5 MB)', () => {
    for (const bytes of Object.values(MAX_IMAGE_BYTES)) expect(bytes).toBeLessThan(4.5 * 1024 * 1024);
  });
});
