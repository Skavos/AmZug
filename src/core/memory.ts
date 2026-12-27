import { createEmptyCard, fsrs, Rating, type Card, type Grade } from 'ts-fsrs';

/**
 * When something comes back. The intervals are calculated by FSRS, the open standard also used in Anki.
 * Kept per item: own mistakes, missed tasks and their tricks, opening moves, lessons, endgames.
 */
export interface Slip { due: number; s: number; d: number; n: number; lapses: number; last: number }
const f = fsrs({ request_retention: 0.88, maximum_interval: 180, enable_fuzz: false, enable_short_term: false });
const DAY = 864e5;

/** The learning day starts at 4 in the morning, so a late evening belongs to the day before. */
export const dayOf = (t: number): number => { const d = new Date(t - 4 * 36e5); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY); };

export type Outcome = 'missed' | 'slow' | 'right' | 'easy';
const GRADE: Record<Outcome, Grade> = { missed: Rating.Again, slow: Rating.Hard, right: Rating.Good, easy: Rating.Easy };
export function review(old: Slip | null, how: Outcome, now: number): Slip {
  const card: Card = old ? { ...createEmptyCard(old.last), due: new Date(old.last), stability: old.s, difficulty: old.d, reps: old.n, lapses: old.lapses, state: 2, last_review: new Date(old.last) } : createEmptyCard(now);
  const c = f.next(card, now, GRADE[how]).card;
  // What went wrong comes back tomorrow, however well it was known before. The app says so.
  return { due: dayOf(now) + (how === 'missed' ? 1 : Math.max(1, Math.round(c.scheduled_days))), s: c.stability, d: c.difficulty, n: (old?.n ?? 0) + 1, lapses: c.lapses, last: now };
}
export const isDue = (s: Slip, now: number): boolean => s.due <= dayOf(now);
/** How likely it is still known. */
export const recall = (s: Slip, now: number): number => f.get_retrievability({ ...createEmptyCard(s.last), stability: s.s, difficulty: s.d, state: 2, last_review: new Date(s.last), reps: s.n }, now, false);
/** Known so well that it need not come back. A trick is met in other tasks all the time, so there less is enough. */
export const settled = (s: Slip, days = 90): boolean => s.s > days && s.n >= 3;
/** How often it was right since it was written down. The first entry is the mistake itself. */
export const times = (s: Slip): number => s.n - 1 - s.lapses;

/** Right is not enough: who had to look for long comes back sooner. Compared with the player's own usual time for tasks of this length. */
export function outcome(right: boolean, helped: boolean, seconds: number, usual: number): Outcome {
  if (!right || helped) return 'missed';
  return seconds > usual * 2.5 ? 'slow' : seconds < usual * 0.4 ? 'easy' : 'right';
}
