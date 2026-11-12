/** Reemplaza `{nombre}` en un texto del diccionario. */
export function fmt(template: string, vars: Record<string, string | number> = {}): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => (key in vars ? String(vars[key]) : match));
}

export type PluralForms = { one: string; other: string };

/** Elige la forma singular o plural; `{n}` se reemplaza por el número. */
export function pluralize(forms: PluralForms, n: number, vars: Record<string, string | number> = {}): string {
  return fmt(n === 1 ? forms.one : forms.other, { n, ...vars });
}
