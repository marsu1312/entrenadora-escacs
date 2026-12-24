import { addDays, dayStr, firstTries, THEMES } from './core.ts';
import type { Analysis, Attempt, Game, Kind, Mistake } from './types.ts';
export const KIND: Record<Kind, string> = { penjada: 'peces mal defensades', 'tactica-permesa': 'combinacions que permets', 'tactica-no-vista': 'material que podies guanyar', 'mat-permes': 'mats que permets', 'mat-no-vist': 'mats que no veus', posicio: 'decisions de posició' };
/** Dilluns de la setmana d'una data. */
export function monday(day: string) { const [y, m, d] = day.split('-').map(Number); return addDays(day, -((new Date(y, m - 1, d).getDay() + 6) % 7)); }
export interface Week { start: string; games: number; win: number; draw: number; loss: number; analysed: number; blunders: number | null; elo: Record<string, number>; attempts: number; hit: number | null; days: number; top: Top[]; vague: number; pace: Record<string, { n: number; blunders: number }> }
/** id: punt feble del diagnòstic amb què es correspon. */
export interface Top { id: string; name: string; advice: string; n: number }
const ID: Record<Kind, string> = { penjada: 'penjades', 'tactica-permesa': 'tactica-permesa', 'tactica-no-vista': 'tactica-no-vista', 'mat-permes': 'mats', 'mat-no-vist': 'mats', posicio: '' };
const DO: Record<string, string> = { penjades: 'Abans de moure, repassa què ataca el rival i què deixa de protegir la peça que mous.', 'tactica-permesa': 'Quan tinguis una jugada triada, busca la resposta més molesta: escacs, captures i amenaces.', 'tactica-no-vista': 'Després de cada jugada rival, pregunta’t què ha deixat sense defensa.', mats: 'Amb els reis exposats, calcula tots els escacs, els teus i els del rival.' };
export const CLASS: Record<string, string> = { bullet: 'bullet', blitz: 'blitz', rapid: 'ràpides', daily: 'diàries' };
export function week(start: string, games: Game[], an: Map<string, Analysis>, at: Attempt[], days: string[], theme: (m: Mistake) => string | null = () => null): Week {
  const end = addDays(start, 7), day = (g: Game) => dayStr(new Date(g.endTime * 1000)), inside = (d: string) => d >= start && d < end;
  const g = games.filter(x => inside(day(x))).sort((a, b) => a.endTime - b.endTime), a = g.flatMap(x => an.get(x.id) ?? []), e = firstTries(at.filter(x => inside(x.date))), count = new Map<string, Top>(), pace: Week['pace'] = {}, elo: Record<string, number> = {};
  for (const x of a) for (const m of x.mistakes) if (m.sev !== 'imprecisio') {
    const t = theme(m), k = m.kind === 'posicio' ? (t ? `posicio-${t}` : '') : m.kind, o = count.get(k) ?? { id: m.kind === 'posicio' ? k : ID[m.kind], name: t ? THEMES[t].name : KIND[m.kind], advice: t ? THEMES[t].advice : DO[ID[m.kind]] ?? '', n: 0 }; o.n++; count.set(k, o);
  }
  for (const x of g) { const y = an.get(x.id); if (y) { const o = (pace[x.timeClass] ??= { n: 0, blunders: 0 }); o.n++; o.blunders += y.mistakes.filter(m => m.sev === 'greu').length; } }
  for (const o of Object.values(pace)) o.blunders /= o.n;
  for (const c of new Set(g.map(x => x.timeClass))) { const l = g.filter(x => x.timeClass === c && x.rating), before = games.filter(x => x.timeClass === c && x.rating && day(x) < start).sort((p, q) => q.endTime - p.endTime)[0]; if (l.length && (before || l.length > 1)) elo[c] = l.at(-1)!.rating - (before ?? l[0]).rating; }
  const vague = count.get('')?.n ?? 0; count.delete(''); // sense tipus concret: no serveix per dir en què centrar-se
  const top = [...count.values()].filter(x => x.n >= 3).sort((p, q) => q.n - p.n).slice(0, 3);
  return { start, games: g.length, win: g.filter(x => x.result === 'win').length, draw: g.filter(x => x.result === 'draw').length, loss: g.filter(x => x.result === 'loss').length, analysed: a.length, blunders: a.length ? a.reduce((s, x) => s + x.mistakes.filter(m => m.sev === 'greu').length, 0) / a.length : null, elo, attempts: e.length, hit: e.length ? (e.filter(x => x.ok).length / e.length) * 100 : null, days: days.filter(inside).length, top, vague, pace };
}
const n1 = (n: number) => n.toFixed(1).replace('.', ',');
/** Només compara si hi ha prou dades a les dues setmanes. */
export function compare(now: Week, was: Week): { better: string[]; worse: string[] } {
  const better: string[] = [], worse: string[] = [];
  // Només si la diferència difícilment és sort. Per ritmes: jugar més bullet una setmana no ha de semblar un empitjorament.
  for (const [k, a] of Object.entries(now.pace)) { const b = was.pace[k]; if (!b || a.n < 3 || b.n < 3) continue; const d = a.blunders - b.blunders; if (Math.abs(d) >= Math.max(0.3, 2 * Math.sqrt(1.5 * ((a.blunders * a.n + b.blunders * b.n) / (a.n + b.n)) * (1 / a.n + 1 / b.n)))) (d < 0 ? better : worse).push(`Errors greus per partida en ${CLASS[k] ?? k}: de ${n1(b.blunders)} a ${n1(a.blunders)}.`); }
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
