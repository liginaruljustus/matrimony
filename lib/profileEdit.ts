/**
 * Self-service profile edits. After a member submits their profile it is
 * locked; they can unlock it themselves once every PROFILE_EDIT_GAP_DAYS,
 * counted from their last submission (no admin request needed).
 */
export const PROFILE_EDIT_GAP_DAYS = 180;

type LockInfo = { isLocked?: boolean | null; lockedAt?: Date | string | null; approvalDate?: Date | string | null };

/** When the member may edit again — null when the profile isn't locked. */
export function nextSelfEditDate(p: LockInfo | null | undefined): Date | null {
  if (!p?.isLocked) return null;
  const from = p.lockedAt ?? p.approvalDate;
  if (!from) return new Date(0);          // no submission date on record → allow
  return new Date(new Date(from).getTime() + PROFILE_EDIT_GAP_DAYS * 24 * 3600 * 1000);
}

export function canSelfEdit(p: LockInfo | null | undefined, now = new Date()): boolean {
  const at = nextSelfEditDate(p);
  return at !== null && at <= now;
}
