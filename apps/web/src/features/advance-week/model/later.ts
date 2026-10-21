import { localIsoDate } from '@/shared/lib';

/**
 * "Позже" on the stalled-week card: hidden until tomorrow for this week (programme + block +
 * week). Kept in localStorage; storage may be blocked, then it lasts for this page only.
 */
const KEY = 'athletic.week.later';
let memory: string | null = null;

const token = (userProgramId: string, block: number, week: number) =>
  `${userProgramId}:${String(block)}:${String(week)}:${localIsoDate()}`;

export function hideStalledWeek(userProgramId: string, block: number, week: number): void {
  memory = token(userProgramId, block, week);
  try {
    localStorage.setItem(KEY, memory);
  } catch {
    /* blocked storage: the memory copy is enough for this page */
  }
}

export function isStalledWeekHidden(userProgramId: string, block: number, week: number): boolean {
  let stored = memory;
  try {
    stored = localStorage.getItem(KEY) ?? memory;
  } catch {
    /* blocked storage: use the memory copy */
  }
  return stored === token(userProgramId, block, week);
}
