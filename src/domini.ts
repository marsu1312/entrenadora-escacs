import { addDays, dayStr, review } from './core.ts';
import { courseOf, CURSOS, type Curs } from './cursos.ts';
import { LLICONS, type Llico } from './escola.ts';
import { jugades, LINIES } from './linies.ts';
import type { Card } from './types.ts';
/** Memòria del que s'ha après. Claus: "v:siciliana:1" (variant; la 0 és la línia principal) i "l:clavada" (lliçó de l'escola). */
export interface Record1 { box: number; due: string; seen: number }
export type Memoria = Record<string, Record1>;
export const passos = (c: Curs, k: number): [string, string][] => (k ? jugades(LINIES[c.id].l[k - 1]) : c.steps.map(s => [s[0], s[1]]));
export const nomLinia = (c: Curs, k: number) => (k ? LINIES[c.id].l[k - 1].t : 'Línia principal');
export const quantes = (c: Curs) => LINIES[c.id].l.length + 1;
const valid = (k: string) => { const [t, id, n] = k.split(':'); if (t === 'l') return LLICONS.some(l => l.id === id); const c = CURSOS.find(x => x.id === id); return t === 'v' && !!c && +n < quantes(c); };
/** Primera vegada: es repassa l'endemà. */
export function apren(m: Memoria, k: string, t = dayStr()) { m[k] ??= { box: 0, due: addDays(t, 1), seen: 1 }; }
/** Un error el fa tornar l'endemà, no el mateix dia: el repàs d'avui s'ha de poder acabar. */
export function repassa(m: Memoria, k: string, ok: boolean, t = dayStr()) {
  const { box, due, seen } = review((m[k] ?? { box: 0, due: t, seen: 0 }) as unknown as Card, ok, t); m[k] = { box, due: due > t ? due : addDays(t, 1), seen };
}
/** Les lliçons d'obertures fetes abans que existís el repàs també hi entren. */
export function pendents(m: Memoria, cursos: Record<string, number>, t = dayStr()): string[] {
  const old = CURSOS.filter(c => cursos[c.id] && !m[`v:${c.id}:0`]).map(c => `v:${c.id}:0`);
  return [...Object.keys(m).filter(k => valid(k) && m[k].due <= t).sort((a, b) => m[a].due.localeCompare(m[b].due)), ...old];
}
export function domini(m: Memoria, c: Curs, base: boolean) {
  const n = quantes(c), r = Array.from({ length: n }, (_, k) => m[`v:${c.id}:${k}`]), sap = r.filter((x, k) => x || (!k && base)).length, fort = r.filter(x => x && x.box >= 3).length;
  return { n, sap, fort, nom: fort === n ? 'Dominada' : sap === n ? 'Apresa' : sap ? 'Començada' : '' };
}
const PER: Record<string, string[]> = { penjades: ['penjades', 'metode'], 'tactica-no-vista': ['doble', 'clavada', 'defensor', 'descobert', 'calcular'], 'tactica-permesa': ['metode', 'defensar', 'doble'], mats: ['mats'], impuls: ['metode', 'temps'], rellotge: ['temps'], 'fase-final': ['oposicio', 'passat', 'torres'], 'fase-obertura': ['objectius'], 'fase-mig joc': ['pitjor', 'columnes', 'forts'] };
/** Primer les lliçons que toquen els punts febles; després, per ordre. */
export function seguent(m: Memoria, febles: string[]): { l: Llico; feble: boolean } | undefined {
  for (const w of febles) for (const id of PER[w] ?? []) if (!m[`l:${id}`]) return { l: LLICONS.find(x => x.id === id)!, feble: true };
  const l = LLICONS.find(x => !m[`l:${x.id}`]); return l && { l, feble: false };
}
/** La variant pendent de les obertures ja començades; primer, les que més es juguen. */
export function seguentLinia(m: Memoria, games: Parameters<typeof courseOf>[0][], cursos: Record<string, number>): { c: Curs; k: number } | undefined {
  const n = new Map<Curs, number>(); for (const g of games) { const c = courseOf(g); if (c) n.set(c, (n.get(c) ?? 0) + 1); }
  for (const c of CURSOS.filter(c => cursos[c.id]).sort((a, b) => (n.get(b) ?? 0) - (n.get(a) ?? 0))) for (let k = 1; k < quantes(c); k++) if (!m[`v:${c.id}:${k}`]) return { c, k };
}
