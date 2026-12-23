import { addDays, dayStr } from './core.ts';
import type { Analysis, Attempt, Game, Kind } from './types.ts';
export const KIND: Record<Kind, string> = { penjada: 'peces mal defensades', 'tactica-permesa': 'combinacions que permets', 'tactica-no-vista': 'material que podies guanyar', 'mat-permes': 'mats que permets', 'mat-no-vist': 'mats que no veus', posicio: 'decisions de posició' };
/** Dilluns de la setmana d'una data. */
export function monday(day: string) { const [y, m, d] = day.split('-').map(Number); return addDays(day, -((new Date(y, m - 1, d).getDay() + 6) % 7)); }
export interface Week { start: string; games: number; win: number; draw: number; loss: number; analysed: number; blunders: number | null; elo: Record<string, number>; attempts: number; hit: number | null; days: number; top: { kind: Kind; n: number } | null }
export function week(start: string, games: Game[], an: Map<string, Analysis>, at: Attempt[], days: string[]): Week {
  const end = addDays(start, 7), day = (g: Game) => dayStr(new Date(g.endTime * 1000)), inside = (d: string) => d >= start && d < end;
  const g = games.filter(x => inside(day(x))).sort((a, b) => a.endTime - b.endTime), a = g.flatMap(x => an.get(x.id) ?? []), e = at.filter(x => inside(x.date)), count = new Map<Kind, number>(), elo: Record<string, number> = {};
  for (const x of a) for (const m of x.mistakes) if (m.sev !== 'imprecisio') count.set(m.kind, (count.get(m.kind) ?? 0) + 1);
  for (const c of new Set(g.map(x => x.timeClass))) { const l = g.filter(x => x.timeClass === c && x.rating), before = games.filter(x => x.timeClass === c && x.rating && day(x) < start).sort((p, q) => q.endTime - p.endTime)[0]; if (l.length && (before || l.length > 1)) elo[c] = l.at(-1)!.rating - (before ?? l[0]).rating; }
  const top = [...count].sort((p, q) => q[1] - p[1])[0];
  return { start, games: g.length, win: g.filter(x => x.result === 'win').length, draw: g.filter(x => x.result === 'draw').length, loss: g.filter(x => x.result === 'loss').length, analysed: a.length, blunders: a.length ? a.reduce((s, x) => s + x.mistakes.filter(m => m.sev === 'greu').length, 0) / a.length : null, elo, attempts: e.length, hit: e.length ? (e.filter(x => x.ok).length / e.length) * 100 : null, days: days.filter(inside).length, top: top && top[1] >= 3 ? { kind: top[0], n: top[1] } : null };
}
const n1 = (n: number) => n.toFixed(1).replace('.', ',');
/** Només compara si hi ha prou dades a les dues setmanes. */
export function compare(now: Week, was: Week): { better: string[]; worse: string[] } {
  const better: string[] = [], worse: string[] = [];
  if (now.analysed >= 3 && was.analysed >= 3) { const d = now.blunders! - was.blunders!; if (Math.abs(d) >= 0.3) (d < 0 ? better : worse).push(`Errors greus per partida: de ${n1(was.blunders!)} a ${n1(now.blunders!)}.`); }
  if (now.attempts >= 10 && was.attempts >= 10) { const d = now.hit! - was.hit!; if (Math.abs(d) >= 5) (d > 0 ? better : worse).push(`Encert als exercicis: del ${Math.round(was.hit!)} % al ${Math.round(now.hit!)} %.`); }
  if (now.days !== was.days && (now.days || was.days)) (now.days > was.days ? better : worse).push(`Dies amb el pla complet: de ${was.days} a ${now.days}.`);
  return { better, worse };
}
/* ---------- Motius que marca la persona ---------- */
export type Reason = 'novist' | 'calcul' | 'pressa';
export const REASON: Record<Reason, { short: string; title: string; habit: string }> = {
  novist: { short: 'No ho havia vist', title: 'No havies vist la jugada', habit: 'Juga una partida i, abans de cada jugada, repassa escacs, captures i amenaces de tots dos.' },
  calcul: { short: 'Ho he calculat malament', title: 'L’havies vist, però l’has calculat malament', habit: 'Juga una partida i, quan calculis, mira una jugada més enllà d’on pararies.' },
  pressa: { short: 'Anava de pressa', title: 'Anaves de pressa', habit: 'Juga una partida amb increment i no moguis cap peça en menys de 5 segons, tret de les recaptures.' },
};
/** El motiu dominant, si n'hi ha prou de marcats. */
export function mainReason(r: Record<string, Reason>): Reason | null {
  const v = Object.values(r); if (v.length < 5) return null;
  const [k, n] = (['novist', 'calcul', 'pressa'] as Reason[]).map(x => [x, v.filter(y => y === x).length] as const).sort((a, b) => b[1] - a[1])[0];
  return n / v.length >= 0.5 ? k : null;
}
