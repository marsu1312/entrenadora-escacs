import { Chess } from 'chess.js';
import { phaseOf, playUci } from './core.ts';
import type { Card } from './types.ts';
export type Raw = [id: string, fen: string, moves: string, rating: number, themes: number[]];
export interface Base { temes: string[]; llista: Raw[] }
export const TEMA: Record<string, string> = { fork: 'atac doble', pin: 'clavada', skewer: 'enfilada', discoveredAttack: 'atac descobert', doubleCheck: 'escac doble', hangingPiece: 'peça sense defensar', trappedPiece: 'peça atrapada', deflection: 'desviació', attraction: 'atracció', defensiveMove: 'jugada defensiva', quietMove: 'jugada tranquil·la', sacrifice: 'sacrifici', backRankMate: 'mat a la primera fila', mateIn1: 'mat en 1', mateIn2: 'mat en 2', mateIn3: 'mat en 3', promotion: 'coronació', advancedPawn: 'peó avançat', pawnEndgame: 'final de peons', rookEndgame: 'final de torres', queenEndgame: 'final de dames', bishopEndgame: 'final d’alfils', knightEndgame: 'final de cavalls', endgame: 'final', opening: 'obertura', middlegame: 'mig joc' };
/** Temes que entrenen cada punt feble. */
export const FOCUS: Record<string, string[]> = {
  penjades: ['hangingPiece', 'trappedPiece', 'defensiveMove'], 'tactica-permesa': ['defensiveMove', 'fork', 'pin', 'skewer'], 'tactica-no-vista': ['fork', 'pin', 'skewer', 'discoveredAttack', 'hangingPiece', 'deflection'],
  mats: ['mateIn1', 'mateIn2', 'mateIn3', 'backRankMate'], 'fase-final': ['pawnEndgame', 'rookEndgame', 'endgame', 'promotion'], 'fase-obertura': ['opening'], 'fase-mig joc': ['middlegame'],
};
export function rng(seed: string) { let h = 2166136261; for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => { h = Math.imul(h ^ (h >>> 15), 2246822507) + 0x9e3779b9 | 0; return ((h ^ (h >>> 13)) >>> 0) / 4294967296; }; }
/** Problemes no vistos, propers al nivell; dos de cada tres, del tema que cal reforçar. */
export function choose(b: Base, level: number, seen: Set<string>, n: number, focus: string[] = [], seed = ''): Raw[] {
  const r = rng(seed), f = new Set(focus.map(t => b.temes.indexOf(t)));
  const pool = b.llista.filter(p => !seen.has(p[0])).map(p => ({ p, k: Math.floor(Math.abs(p[3] - level) / 125) + r() * 0.99, f: p[4].some(t => f.has(t)) })).sort((x, y) => x.k - y.k);
  const near = pool.filter(x => x.f && x.k < 3).slice(0, Math.ceil((n * 2) / 3)), rest = pool.filter(x => !near.includes(x)).slice(0, n - near.length);
  return [...near, ...rest].map(x => x.p);
}
export function toCard(b: Base, [id, fen, moves, rate, th]: Raw, today: string): Card {
  const c = new Chess(fen), mv = moves.split(' '); playUci(c, mv[0]); const start = c.fen(), names = th.map(i => b.temes[i]), line: string[] = [];
  for (const u of mv.slice(1)) line.push(playUci(c, u)!.san);
  const own = names.filter(t => !['endgame', 'middlegame', 'opening'].includes(t) || names.length === 1);
  return {
    id: `lichess:${id}`, gameId: 'lichess', ply: 0, fen: start, prev: mv[0], color: start.split(' ')[1] === 'w' ? 'white' : 'black', phase: phaseOf(start, 30), kind: names.some(t => t.startsWith('mate') || t === 'backRankMate') ? 'mat-no-vist' : 'tactica-no-vista', played: '',
    solutions: [mv[1]], steps: Array.from({ length: (mv.length - 2) >> 1 }, (_, i) => ({ reply: mv[2 + i * 2], solutions: [mv[3 + i * 2]] })), line, text: `Tema: ${(own.length ? own : names).map(t => TEMA[t]).join(', ')}.`, box: 0, due: today, seen: 0, rate,
  };
}
export const startLevel = (elo: number) => Math.max(650, Math.min(2150, Math.round((elo || 900) + 100)));
/** Ajust Elo: es mou més de pressa als primers problemes. */
export const adjust = (level: number, rate: number, ok: boolean, n: number) => Math.round(Math.max(500, Math.min(2400, level + (n < 20 ? 48 : 20) * ((ok ? 1 : 0) - 1 / (1 + 10 ** ((rate - level) / 400))))));
