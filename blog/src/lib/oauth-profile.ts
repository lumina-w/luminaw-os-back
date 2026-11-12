/** Datos de perfil público que un proveedor OAuth permite completar solo. */

/** URL del perfil de GitHub a partir del `login` del perfil OAuth, o null si no es válido. */
export function githubProfileUrl(profile: unknown): string | null {
  const login = (profile as { login?: unknown } | null | undefined)?.login;
  // Reglas de GitHub: 1 a 39 caracteres, alfanuméricos y guiones, sin guion al inicio ni al final.
  if (typeof login !== 'string' || !/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/.test(login)) return null;
  return `https://github.com/${login}`;
}

/** Links del perfil con `key` completado; null si ya tenía uno (no se pisa lo que la persona escribió). */
export function withLinkIfEmpty(links: unknown, key: string, url: string): Record<string, string> | null {
  const current =
    links && typeof links === 'object' && !Array.isArray(links) ? (links as Record<string, string>) : {};
  return current[key] ? null : { ...current, [key]: url };
}
