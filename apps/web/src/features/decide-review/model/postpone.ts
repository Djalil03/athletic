import { localIsoDate } from '@/shared/lib';

/**
 * "Later" on Today: the session is shown instead of the review until the end of the day. Kept
 * per review (programme + block) in localStorage; storage may be blocked, then "later" lasts
 * for this page only.
 */
const KEY = 'athletic.review.later';
let memory: string | null = null;

const token = (userProgramId: string, block: number) =>
  `${userProgramId}:${String(block)}:${localIsoDate()}`;

export function postponeReview(userProgramId: string, block: number): void {
  memory = token(userProgramId, block);
  try {
    localStorage.setItem(KEY, memory);
  } catch {
    /* blocked storage: the memory copy is enough for this page */
  }
}

export function isReviewPostponed(userProgramId: string, block: number): boolean {
  let stored = memory;
  try {
    stored = localStorage.getItem(KEY) ?? memory;
  } catch {
    /* blocked storage: use the memory copy */
  }
  return stored === token(userProgramId, block);
}
