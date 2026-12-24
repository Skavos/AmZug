import type { Game, Save } from './save.ts';

/**
 * What kind of mistake it was, seen from the thought that would have stopped it. A motif says what the opponent does,
 * this says what the player forgot to look at. From the most frequent one comes the plan for the next games, and
 * whether it worked is told apart from who won: the opponents grow along, so results alone hide the progress.
 */
export type Cause = 'offered' | 'overlooked' | 'unguarded' | 'mate' | 'answer' | 'missed' | 'other';
export const CAUSES: Cause[] = ['offered', 'overlooked', 'unguarded', 'mate', 'answer', 'missed'];
/** Name of the mistake and the plan against it, as when and then. */
export const HABIT: Record<Exclude<Cause, 'other'>, { name: string; plan: string }> = {
  offered: { name: 'Auf angegriffenes Feld gezogen', plan: 'Wenn ich ein Feld aussuche, schaue ich, wer dort schlagen kann.' },
  overlooked: { name: 'Angriff übersehen', plan: 'Wenn der Gegner gezogen hat, schaue ich, was er jetzt angreift.' },
  unguarded: { name: 'Deckung weggezogen', plan: 'Wenn ich eine Figur bewegen will, schaue ich, was sie gerade deckt.' },
  mate: { name: 'Matt zugelassen', plan: 'Wenn der Gegner gezogen hat, schaue ich, wo er Schach geben kann.' },
  answer: { name: 'Antwort übersehen', plan: 'Wenn ich einen Zug gefunden habe, suche ich zuerst die stärkste Antwort.' },
  missed: { name: 'Chance liegen gelassen', plan: 'Wenn der Gegner gezogen hat, schaue ich, was jetzt ungedeckt ist.' },
};
/** What a game showed besides its result. */
export interface Tally {
  /** Own moves that were looked at, without the decided stretches. */
  own: number;
  slips: Partial<Record<Cause, number>>;
  /** Serious mistakes of the opponent, and how many of them the player used. */
  given: number;
  taken: number;
  /** Own moves in a row without a serious mistake. */
  clean: number;
}
export const sum = (t: Pick<Tally, 'slips'>): number => Object.values(t.slips).reduce((a, b) => a + b, 0);

export interface Aim { cause: Exclude<Cause, 'other'>; day: number; /** Mistakes for each own move before the plan. */ before: number; own: number; slips: number }
export interface Reached { cause: Exclude<Cause, 'other'>; day: number; before: number; after: number }

/** So many own moves are looked at before something is said to have changed. */
export const PROOF = 60;
/** How likely so few mistakes are when nothing has changed. Below this it is not luck any more. */
const LUCK = 0.01;
const luck = (seen: number, meant: number): number => { let p = Math.exp(-meant), all = p; for (let k = 1; k <= seen; k++) { p *= meant / k; all += p; } return all; };
/** Later than this the plan is chosen anew. */
export const TIRED = 260;
const tallied = (games: readonly Game[]): Tally[] => games.flatMap((g) => (g.tally ? [g.tally] : []));

/** The plan for the most frequent kind of mistake, once there is enough to tell. */
export function pickAim(games: readonly Game[], day: number, not?: Cause): Aim | null {
  let own = 0; const n: Partial<Record<Cause, number>> = {};
  for (const t of tallied(games).reverse()) { if (own >= 200) break; own += t.own; for (const [k, x] of Object.entries(t.slips) as [Cause, number][]) n[k] = (n[k] ?? 0) + x; }
  const top = CAUSES.filter((c) => c !== not && (n[c] ?? 0) >= 3).sort((a, b) => n[b]! - n[a]!)[0];
  if (!top || own < 40) return null;
  // The highest of several counts is partly chance. Pulled towards the average, so the plan does not take credit for luck.
  const usual = CAUSES.reduce((s, c) => s + (n[c] ?? 0), 0) / CAUSES.length / own;
  return { cause: top as Aim['cause'], day, before: (n[top]! + 120 * usual) / (own + 120), own: 0, slips: 0 };
}
/** After a game: counts for the plan, and ends it when the mistake has become clearly rarer, by at least half and not by chance. */
export function follow(s: Pick<Save, 'aim' | 'reached' | 'games'>, t: Tally | undefined, day: number): { aim: Aim | null; reached: Reached[] } {
  const aims = s.reached;
  if (!s.aim) return { aim: pickAim(s.games, day, aims.at(-1)?.cause), reached: aims };
  if (!t) return { aim: s.aim, reached: aims };
  const a = { ...s.aim, own: s.aim.own + t.own, slips: s.aim.slips + (t.slips[s.aim.cause] ?? 0) }, now = a.slips / Math.max(1, a.own);
  if (a.own >= PROOF && now <= a.before / 2 && luck(a.slips, a.before * a.own) < LUCK) return { aim: pickAim(s.games, day, a.cause), reached: [...aims, { cause: a.cause, day, before: a.before, after: now }] };
  return { aim: a.own >= TIRED ? pickAim(s.games, day) : a, reached: aims };
}

/** Mistakes in so many own moves as this game had, going by the games before it. Null when they say too little. */
export function usual(games: readonly Game[], own: number, of: (t: Tally) => number = sum): number | null {
  const t = tallied(games).slice(-20), all = t.reduce((s, x) => s + x.own, 0);
  return t.length < 3 || all < 60 ? null : (t.reduce((s, x) => s + of(x), 0) / all) * own;
}
/** The longest stretch without a serious mistake in all games so far. */
export const longest = (games: readonly Game[]): number => Math.max(0, ...tallied(games).map((t) => t.clean));
/** Mistakes of each kind in 40 own moves, which is about one game: lately and before that. */
export function habits(games: readonly Game[]): { cause: Aim['cause']; now: number; was: number | null }[] {
  const t = tallied(games), late: Tally[] = [], old: Tally[] = []; let n = 0;
  for (const x of [...t].reverse()) { if (n < 160) late.push(x); else old.push(x); n += x.own; }
  const per = (list: Tally[], c: Cause): number | null => { const own = list.reduce((s, x) => s + x.own, 0); return own < 60 ? null : (list.reduce((s, x) => s + (x.slips[c] ?? 0), 0) / own) * 40; };
  if (per(late, 'mate') === null) return [];
  return CAUSES.map((c) => ({ cause: c as Aim['cause'], now: per(late, c)!, was: per(old, c) })).sort((a, b) => b.now - a.now);
}
