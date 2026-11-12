export const COVER_KINDS = [
  'geometric-w',
  'lock',
  'grid',
  'chart',
  'horizon',
  'schema',
  'key',
  'wave',
  'support',
  'branches',
  'doc',
  'shield',
] as const;
export const COVER_PALETTES = ['dark', 'blue', 'paper'] as const;

export type CoverKind = (typeof COVER_KINDS)[number];
export type CoverPalette = (typeof COVER_PALETTES)[number];
export type CoverSpec = { kind: CoverKind; palette: CoverPalette };

// Arte por defecto según categoría, en el espíritu de los covers del diseño
// (seguridad → candado/llave/escudo, producto → gráfica/horizonte...). El
// slug elige la variante para que dos posts seguidos no se vean iguales.
const KINDS_BY_CATEGORY: Record<string, CoverKind[]> = {
  ia: ['schema', 'wave', 'branches'],
  producto: ['geometric-w', 'chart', 'horizon', 'support'],
  diseno: ['grid', 'doc', 'wave'],
  desarrollo: ['schema', 'branches', 'grid', 'wave'],
  seguridad: ['lock', 'key', 'shield'],
};

function hash(value: string): number {
  let h = 2166136261;
  for (let i = 0; i < value.length; i++) {
    h ^= value.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Cover geométrico determinístico para posts sin imagen de portada. */
export function coverFor(slug: string, category: string, featured = false): CoverSpec {
  if (featured) return { kind: 'geometric-w', palette: 'dark' };
  const kinds = KINDS_BY_CATEGORY[category] ?? [...COVER_KINDS];
  const h = hash(slug);
  return { kind: kinds[h % kinds.length], palette: COVER_PALETTES[(h >>> 8) % COVER_PALETTES.length] };
}
