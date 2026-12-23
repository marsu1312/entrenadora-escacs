import type { Line } from './types.ts';
export type Level = 'facil' | 'tu' | 'fort' | 'maxim';
export const LEVELS: Record<Level, string> = { facil: 'Fàcil', tu: 'Semblant a tu', fort: 'Fort', maxim: 'Màxim' };
/** nodes i variants que mira, i com de sovint tria una jugada pitjor (en centèsimes de peó). */
export function strength(l: Level, elo: number) {
  return { facil: { nodes: 5_000, multipv: 6, t: 170 }, tu: { nodes: 10_000, multipv: 6, t: Math.max(15, Math.min(130, (2300 - (elo || 1000)) / 11)) }, fort: { nodes: 40_000, multipv: 3, t: 12 }, maxim: { nodes: 200_000, multipv: 1, t: 0 } }[l];
}
export function pick(ls: Line[], white: boolean, t: number, rnd: () => number = Math.random): string {
  if (!t || ls.length < 2) return ls[0].pv[0];
  const v = ls.map(l => (l.mate !== undefined ? Math.sign(l.mate) * 3000 : Math.max(-2000, Math.min(2000, l.cp ?? 0))) * (white ? 1 : -1)), w = v.map(x => Math.exp(-(v[0] - x) / t));
  let r = rnd() * w.reduce((a, b) => a + b, 0); for (let i = 0; i < w.length; i++) if ((r -= w[i]) <= 0) return ls[i].pv[0];
  return ls[0].pv[0];
}
export type Goal = 'guanyar' | 'taules' | 'convertir' | 'igualtat' | 'resistir';
export const goalFor = (win: number): Goal => (win >= 60 ? 'convertir' : win >= 40 ? 'igualtat' : 'resistir');
export const GOAL: Record<Goal, string> = { guanyar: 'Has de guanyar.', taules: 'Has d’aconseguir taules.', convertir: 'Tens avantatge: converteix-lo en victòria.', igualtat: 'La posició està igualada: intenta agafar avantatge.', resistir: 'Estàs pitjor: posa-ho tan difícil com puguis.' };
/** result: resultat per a la persona, o null si ha parat abans del final. */
export function verdict(goal: Goal, result: 'win' | 'loss' | 'draw' | null, start: number, now: number): { ok: boolean; title: string } {
  if (result === 'win') return { ok: true, title: 'Has guanyat' };
  if (goal === 'guanyar') return { ok: false, title: result === 'draw' ? 'Ha acabat en taules, i es podia guanyar' : result ? 'Has perdut' : 'Encara no l’has guanyada' };
  if (goal === 'taules') return { ok: result === 'draw' || (!result && now >= 40), title: result === 'draw' ? 'Taules: ben defensat' : result ? 'Has perdut, i es podia empatar' : now >= 40 ? 'Has aguantat la posició' : 'La posició ja estava perduda' };
  if (result === 'draw') return { ok: goal !== 'convertir', title: goal === 'convertir' ? 'Taules: se t’ha escapat l’avantatge' : 'Taules' };
  if (result === 'loss') return { ok: false, title: 'Has perdut' };
  const ok = now >= start - 5; return { ok, title: now >= start + 5 ? 'Has millorat la posició' : ok ? 'Has mantingut la posició' : 'Has perdut terreny' };
}
