import type { Approval, Section, UserSummary } from '../types/api';

/** A write by a collaborator answers 202 with the pending approval instead of the saved record. */
export function isPendingApproval(value: unknown): value is Approval {
  return (
    typeof value === 'object' &&
    value !== null &&
    'resource' in value &&
    (value as Approval).status === 'pending'
  );
}

/** Whether the user sees edit controls for a section, and whether their writes wait for approval. */
export function writeAccess(user: UserSummary | null, section: Section) {
  const direct = user?.role === 'owner';
  const viaApproval = !direct && Boolean(user?.requestable_sections?.includes(section));
  return { canEdit: direct || viaApproval, viaApproval };
}
