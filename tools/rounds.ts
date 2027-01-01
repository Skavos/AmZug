/** Reproduce the audit against the shipped bank. Synthetic choices, no human learning data. */
import { readFileSync } from 'node:fs';
import { Bank } from '../src/core/bank.ts';
import { dayOf } from '../src/core/memory.ts';
import { did, makeRound, place, placing, PLACING, solved, stated, type Item } from '../src/core/plan.ts';
import { rng } from '../src/core/rng.ts';
import { fresh, trim } from '../src/core/save.ts';
import { increased, newSkill, strengthIn } from '../src/core/skill.ts';

const bank = Bank.read(readFileSync(new URL('../public/aufgaben.tsv', import.meta.url), 'utf8'));
const DAY = 864e5;

// Hold strength fixed and remove reviews to isolate the available mix.
for (const m of [650, 1000, 1400, 1800]) {
  let total = 0, traps = 0;
  for (let seed = 0; seed < 10; seed++) {
    const s = place({ ...fresh(), skill: newSkill(m, 75) }), r = rng(seed + 17);
    for (let n = 0; n < 10; n++) {
      const now = 1760000000000 + n * DAY;
      for (const it of makeRound(s, bank, now, r)) {
        if (it.k !== 'task') throw new Error('Unexpected review');
        total++; traps += Number(it.task.kind === 'trap'); s.seen[it.task.id] = dayOf(now);
      }
    }
  }
  console.log({ m, traps, total });
}

const profiles = [
  ['rapid', 650, 650], ['over', 700, 1700], ['under', 1650, 650], ['traps', 1400, 1300], ['mood', 1050, 950],
  ['help', 1100, 950], ['memory', 1050, 950], ['irregular', 1050, 950], ['pause', 1050, 950], ['steady', 1050, 950],
] as const;
let shown = 0, withoutHit = 0, roundedAway = 0;
for (const [profile, base, guess] of profiles) {
  let total = 0, correct = 0, initial = 0, final = 0;
  for (let seed = 0; seed < 6; seed++) {
    let s = { ...fresh(), skill: stated(guess) }, now = 1700000000000;
    const r = rng(113 + seed);
    function solve(it: Item, day: number): void {
      if (it.k !== 'task') throw new Error('Unexpected item');
      let m: number = base;
      if (profile === 'rapid') m += day * 12;
      if (profile === 'traps' && it.task.kind === 'trap') m -= 450;
      if (profile === 'mood') m += day % 2 ? 250 : -250;
      const helped = profile === 'help' && r() < 0.5;
      const right = r() < (it.back ? (profile === 'memory' ? 1 : 0.8) : 1 / (1 + 10 ** ((it.task.level - m) / 400)));
      if (day && !it.back) { total++; correct += Number(right && !helped); }
      s = solved(s, it, { right, helped, seconds: profile === 'mood' ? 60 : 12 }, now);
    }
    for (let i = 0; i < PLACING; i++) solve(placing(s, bank, r, i)!, 0);
    s = place(s); initial += s.placed!;
    const rating = s.rating;
    for (let day = 1; day <= 28; day++) {
      now += DAY * (profile === 'irregular' ? 1 + Math.floor(r() * 5) : profile === 'pause' && day === 15 ? 60 : 1);
      const old = s.skill, tasks = makeRound(s, bank, now, r);
      for (const it of tasks) solve(it, day);
      const motifs = [...new Set(tasks.flatMap(x => x.k === 'task' && !x.back && x.task.motif ? [x.task.motif] : []))];
      // The former display picked two motifs by change in raw strength and always printed at least +1.
      const pc = (x: number): number => Math.round(100 / (1 + 10 ** ((rating.m - x) / 400)));
      const candidates = motifs.map(m => ({ m, diff: strengthIn(s.skill, m) - strengthIn(old, m) }));
      for (const { m } of candidates.filter(x => x.diff > 8).sort((a, b) => b.diff - a.diff).slice(0, 2)) {
        shown++;
        if ((s.skill.by[m]?.right ?? 0) === (old.by[m]?.right ?? 0)) withoutHit++;
        if (pc(strengthIn(old, m)) === pc(strengthIn(s.skill, m))) roundedAway++;
      }
      for (const m of motifs) {
        const gain = increased(old, s.skill, m, rating.m);
        if (gain && (gain.is <= gain.was || s.skill.by[m]!.right <= (old.by[m]?.right ?? 0))) throw new Error(profile);
      }
      s = trim(did(s, 'round', now), now);
      if (s.rating.m !== rating.m || s.rating.n !== rating.n) throw new Error('Training changed rating');
    }
    final += s.skill.all.m;
  }
  console.log(profile, Math.round(initial / 6), Math.round(final / 6), Math.round(100 * correct / total));
}
console.log({ shown, withoutHit, roundedAway });
