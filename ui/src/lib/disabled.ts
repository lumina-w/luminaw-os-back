/**
 * A disabled control always says why: `disabledReason` is required whenever `disabled` may be
 * true, and is shown in a tooltip (or as a caption inside option lists).
 */
export type DisabledState =
  { disabled?: false; disabledReason?: string } | { disabled: boolean; disabledReason: string };

/** Joins `aria-describedby` ids, dropping empty ones. */
export function describedBy(...ids: (string | false | undefined)[]): string | undefined {
  return ids.filter(Boolean).join(' ') || undefined;
}
