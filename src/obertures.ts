import { Chess } from 'chess.js';
import type { Analysis, Color, Game, Mistake } from './types.ts';
export interface Deviation { id: string; opening: string; color: Color; ply: number; fen: string; line: string[]; mistake: Mistake; game: string; games: string[]; loss: number }
export interface Drill { box: number; due: string; seen: number; solutions?: string[]; skip?: boolean }
/** Què toca avui: el que demana el punt feble principal; si no, un dia obertura i l'altre final. */
export function extraType(weak: string | undefined, day: string, opening: boolean, final: boolean): 'obertura' | 'final' | null {
  if (!opening || !final) return opening ? 'obertura' : final ? 'final' : null;
  if (weak === 'fase-final') return 'final'; if (weak?.startsWith('obertura-') || weak === 'fase-obertura') return 'obertura';
  const [y, m, d] = day.split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / 864e5) % 2 ? 'obertura' : 'final';
}
const epd = (f: string) => f.split(' ').slice(0, 4).join(' ');
/** Primer moment de cada partida on surts del bon camí, agrupat per posició. */
export function deviations(games: Game[], an: Map<string, Analysis>): Deviation[] {
  const m = new Map<string, Deviation>();
  for (const g of games) {
    const x = an.get(g.id)?.mistakes.find(y => y.ply < 24 && y.phase === 'obertura'); if (!x || !g.opening) continue;
    const id = `${g.color}|${epd(x.fen)}`, d = m.get(id);
    if (d) { d.games.push(g.id); d.loss += x.loss; continue; }
    const c = new Chess(); try { c.loadPgn(g.pgn); } catch { continue; }
    m.set(id, { id, opening: g.opening, color: g.color, ply: x.ply, fen: x.fen, line: c.history({ verbose: true }).slice(0, x.ply).map(y => y.lan), mistake: x, game: g.id, games: [g.id], loss: x.loss });
  }
  return [...m.values()].sort((a, b) => b.loss - a.loss);
}
