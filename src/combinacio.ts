import { Chess } from 'chess.js';
import { playUci, winPct, type Evaluate } from './core.ts';
import type { Card, Line, Step } from './types.ts';

const mine = (l: Line, white: boolean) => (white ? winPct(l) : 100 - winPct(l));
const mates = (l: Line, white: boolean) => l.mate !== undefined && l.mate > 0 === white;
/** La jugada bona, si és clarament l'única. */
export function onlyMove(ls: Line[], white: boolean): string | null {
  const [a, b] = ls; if (!a?.pv[0] || !b) return null;
  if (mates(a, white)) return mates(b, white) ? null : a.pv[0];
  return mine(a, white) - mine(b, white) >= 10 ? a.pv[0] : null;
}
/** Allarga un exercici mentre la jugada següent sigui també única. */
export async function extend(c: Pick<Card, 'fen' | 'solutions'>, evaluate: Evaluate, max = 2): Promise<Step[]> {
  const g = new Chess(c.fen), white = g.turn() === 'w', out: Step[] = []; let sol = c.solutions[0];
  while (out.length < max) {
    if (!playUci(g, sol) || g.isGameOver()) break;
    const r = (await evaluate(g.fen(), 80_000, 1))[0]?.pv[0]; if (!r || !playUci(g, r) || g.isGameOver() || g.moves().length < 2) break;
    const u = onlyMove(await evaluate(g.fen(), 150_000, 2), white); if (!u) break;
    out.push({ reply: r, solutions: [u] }); sol = u;
  }
  return out;
}
/** Posició on toca jugar al pas k, i l'última jugada feta. */
export function positionAt(c: Pick<Card, 'fen' | 'prev' | 'solutions' | 'steps'>, k: number): { chess: Chess; last?: string } {
  const g = new Chess(c.fen); let last = c.prev, sol = c.solutions[0];
  for (const s of (c.steps ?? []).slice(0, k)) { playUci(g, sol); playUci(g, s.reply); last = s.reply; sol = s.solutions[0]; }
  return { chess: g, last };
}
export const solutionsAt = (c: Pick<Card, 'solutions' | 'steps'>, k: number) => (k ? c.steps![k - 1].solutions : c.solutions);
export function accepts(c: Pick<Card, 'fen' | 'prev' | 'solutions' | 'steps'>, k: number, uci: string): boolean {
  if (solutionsAt(c, k).includes(uci)) return true;
  const { chess } = positionAt(c, k); return !!playUci(chess, uci) && chess.isCheckmate();
}
