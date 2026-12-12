import { describe, expect, it } from 'vitest';

import { pageHref, paginate, parsePage } from '@/lib/pagination';

describe('parsePage', () => {
  it('acepta enteros positivos', () => {
    expect(parsePage('3')).toBe(3);
    expect(parsePage(['2', '5'])).toBe(2);
  });

  it('cae a 1 con valores no válidos', () => {
    for (const value of [undefined, '', '0', '-2', '1.5', 'abc', 'NaN']) expect(parsePage(value)).toBe(1);
  });

  it('acota páginas absurdas', () => {
    expect(parsePage('99999999')).toBe(10_000);
  });
});

describe('paginate', () => {
  it('calcula páginas y offset', () => {
    expect(paginate(25, 2, 12)).toEqual({ page: 2, totalPages: 3, skip: 12, take: 12, outOfRange: false });
  });

  it('una lista vacía tiene una página', () => {
    expect(paginate(0, 1, 12)).toEqual({ page: 1, totalPages: 1, skip: 0, take: 12, outOfRange: false });
  });

  it('el total exacto no crea una página de más', () => {
    expect(paginate(24, 2, 12).totalPages).toBe(2);
    expect(paginate(25, 3, 12).totalPages).toBe(3);
  });

  it('marca y acota las páginas fuera de rango', () => {
    const info = paginate(10, 7, 12);
    expect(info.outOfRange).toBe(true);
    expect(info.page).toBe(1);
  });
});

describe('pageHref', () => {
  it('omite page en la primera página y los params vacíos', () => {
    expect(pageHref('/', {}, 1)).toBe('/');
    expect(pageHref('/', { category: undefined }, 1)).toBe('/');
    expect(pageHref('/category/ai', { sort: 'popular' }, 1)).toBe('/category/ai?sort=popular');
  });

  it('agrega page desde la segunda', () => {
    expect(pageHref('/', { category: 'ai' }, 2)).toBe('/?category=ai&page=2');
    expect(pageHref('/admin/users', {}, 3)).toBe('/admin/users?page=3');
  });
});
