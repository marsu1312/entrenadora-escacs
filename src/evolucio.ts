import { mostra } from './core.ts';
import { KIND } from './setmana.ts';
import { THEMES } from './core.ts';
import type { Analysis, Game, Kind, Mistake } from './types.ts';
/** Errors per partida abans i ara. `canvi` només diu millor o pitjor si la diferència difícilment és sort. */
export interface Evo { id: string; name: string; abans: number; ara: number; canvi: 'millor' | 'pitjor' | 'igual'; total: number }
const TIPUS: [string, Kind[]][] = [['penjades', ['penjada']], ['tactica-permesa', ['tactica-permesa']], ['tactica-no-vista', ['tactica-no-vista']], ['mats', ['mat-permes', 'mat-no-vist']]];
export const MIN_EVO = 14;
/** Compara les últimes partides amb les anteriors, sempre del mateix ritme. Es compta per jugada, perquè una partida curta no sembli millor. */
export function evolucio(games: Game[], an: Map<string, Analysis>, theme: (m: Mistake) => string | null = () => null): { n: number; ritme: string; ara: number; abans: number; l: Evo[] } {
  const { games: g, ritme } = mostra(games, an, 45), n = g.length, k = Math.min(15, n >> 1), A = g.slice(0, k), B = g.slice(k), r = { n, ritme, ara: A.length, abans: B.length, l: [] as Evo[] };
  if (n < MIN_EVO) return r;
  const jugades = (x: Game) => Object.values(an.get(x.id)!.moves).reduce((a, b) => a + b, 0), jug = (l: Game[]) => l.reduce((s, x) => s + jugades(x), 0), ma = jug(A), mb = jug(B), mitjana = (ma + mb) / n; if (!ma || !mb) return r;
  const fila = (id: string, name: string, f: (m: Mistake) => boolean): Evo => {
    const u = (x: Game) => an.get(x.id)!.mistakes.filter(m => m.sev !== 'imprecisio' && f(m)).length, c = (l: Game[]) => l.reduce((s, x) => s + u(x), 0), a = c(A), b = c(B), p = (a + b) / (ma + mb);
    // Els errors van a ratxes: hi ha partides amb molts i partides amb cap. La incertesa es mesura amb el que varia d'una partida a l'altra, no només amb el recompte.
    const v = Math.max(1, g.reduce((s, x) => s + (u(x) - p * jugades(x)) ** 2 / (p * jugades(x) || 1), 0) / (n - 2)), z = p ? (a / ma - b / mb) / Math.sqrt(v * p * (1 / ma + 1 / mb)) : 0, cal = id === 'greus' ? 2 : 2.6;
    return { id, name, abans: (b / mb) * mitjana, ara: (a / ma) * mitjana, canvi: a + b >= 8 && z <= -cal ? 'millor' : a + b >= 8 && z >= cal ? 'pitjor' : 'igual', total: a + b };
  };
  r.l = [fila('greus', 'errors greus de tota mena', m => m.sev === 'greu'), ...TIPUS.map(([id, ks]) => fila(id, KIND[ks[0]], m => ks.includes(m.kind))), ...Object.entries(THEMES).map(([t, x]) => fila(`posicio-${t}`, x.name, m => m.kind === 'posicio' && theme(m) === t))].filter((x, i) => !i || x.total >= 4);
  return r;
}
