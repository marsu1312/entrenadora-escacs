import { describe, expect, it } from 'vitest';
import { Chess } from 'chess.js';
import { addDays, analyse, catalan, classify, clocks, diagnose, explain, fromApi, fromPgn, makeCards, openingName, playUci, review, session, streak, timeClass, winPct } from '../src/core.ts';
import { monthsToFetch } from '../src/api.ts';
import { Engine } from '../src/engine.ts';
import type { Analysis, Card, Game, Line } from '../src/types.ts';
import demo from '../src/demo.json';

const PGN = `[Event "Live Chess"]
[White "Jo"]
[Black "Rival"]
[Result "0-1"]
[UTCDate "2026.12.01"]
[UTCTime "10:00:00"]
[EndDate "2026.12.01"]
[EndTime "10:05:00"]
[WhiteElo "1000"]
[BlackElo "1010"]
[TimeControl "180+2"]
[Termination "Rival won by checkmate"]
[ECOUrl "https://www.chess.com/openings/Barnes-Opening-Fools-Mate"]
[Link "https://www.chess.com/game/live/1"]

1. f3 {[%clk 0:03:01]} 1... e5 {[%clk 0:03:00.9]} 2. g4 {[%clk 0:02:59]} 2... Qh4# {[%clk 0:02:58]} 0-1`;
const mv = (fen: string, u: string) => playUci(new Chess(fen), u)!;
const card = (o: Partial<Card>): Card => ({ id: 'a', gameId: 'g', ply: 0, fen: '', color: 'white', kind: 'posicio', phase: 'final', played: '', solutions: [], line: [], text: '', box: 0, due: '2026-01-01', seen: 0, ...o });

describe('classificació', () => {
  it('converteix avaluacions en probabilitat', () => { expect(winPct({ cp: 0, pv: [] })).toBe(50); expect(winPct({ mate: -2, pv: [] })).toBe(0); expect(winPct({ cp: 300, pv: [] })).toBeCloseTo(75.1, 0); });
  it('respecta els llindars', () => expect([4.9, 5, 10, 15].map(classify)).toEqual([null, 'imprecisio', 'error', 'greu']));
  it('tradueix la notació', () => { expect(catalan('Rxd8+')).toBe('Txd8+'); expect(catalan('Kb1')).toBe('Rb1'); expect(catalan('e8=Q')).toBe('e8=D'); expect(catalan('O-O')).toBe('O-O'); });
});
describe('explicacions', () => {
  it('detecta una peça penjada', () => { const f = '4k3/8/8/3p4/8/2N5/4P3/4K3 w - - 0 1'; const e = explain(undefined, mv(f, 'c3e4'), { cp: 300, pv: ['c3d5'] }, { cp: 0, pv: ['d5e4', 'e1d2'] }, 75, 50); expect(e.kind).toBe('penjada'); expect(e.text).toContain('el cavall de e4'); });
  it('no acusa un canvi igualat', () => { const f = '3rk3/8/8/8/8/8/4P3/3RK3 w - - 0 1'; const e = explain(undefined, mv(f, 'd1d8'), { cp: 20, pv: ['e2e3'] }, { cp: 0, pv: ['e8d8'] }, 51, 40); expect(e.kind).toBe('posicio'); });
  it('detecta un mat no vist, també amb negres', () => { const f = 'rnbqkbnr/pppp1ppp/8/4p3/6P1/5P2/PPPPP2P/RNBQKBNR b KQkq - 0 2'; expect(explain(undefined, mv(f, 'a7a6'), { mate: -1, pv: ['d8h4'] }, { cp: 0, pv: ['h2h3'] }, 100, 50)).toEqual({ kind: 'mat-no-vist', text: 'Tenies mat en 1 començant per Dh4#.' }); });
  it('detecta material que es podia guanyar', () => { const f = '4k3/8/8/3q4/8/2N5/8/4K3 w - - 0 1'; expect(explain(undefined, mv(f, 'e1e2'), { cp: 400, pv: ['c3d5', 'e8d7'] }, { cp: -500, pv: ['d5e5'] }, 80, 15).kind).toBe('tactica-no-vista'); });
});
describe('importació', () => {
  it('llegeix PGN de Chess.com', () => { const g = fromPgn(PGN + '\n\n' + PGN.replace('"Jo"', '"Altre"'), 'jo'); expect(g).toHaveLength(1); expect(g[0]).toMatchObject({ color: 'white', result: 'loss', rating: 1000, reason: 'checkmated', timeClass: 'blitz', opening: 'Barnes Opening' }); expect(clocks(PGN)).toEqual([181, 180.9, 179, 178]); });
  it('descarta partides en curs', () => expect(fromPgn(PGN.replace('Result "0-1"', 'Result "*"'), 'jo')).toHaveLength(0));
  it('llegeix el format de l’API i descarta variants', () => {
    const g = { url: 'u', uuid: 'x', pgn: PGN, end_time: 5, rules: 'chess', time_class: 'blitz', time_control: '180+2', white: { username: 'JO', rating: 1, result: 'timeout' }, black: { username: 'Rival', rating: 2, result: 'win' } };
    expect(fromApi(g, 'jo')).toMatchObject({ id: 'x', result: 'loss', reason: 'timeout', color: 'white' }); expect(fromApi({ ...g, rules: 'chess960' }, 'jo')).toBeNull();
  });
  it('noms i ritmes', () => { expect(openingName('https://www.chess.com/openings/Sicilian-Defense-Najdorf-Variation-6.Be2')).toBe('Sicilian Defense'); expect(['60', '180+2', '600', '1/86400'].map(timeClass)).toEqual(['bullet', 'blitz', 'rapid', 'daily']); });
  it('només demana els mesos necessaris', () => { const u = ['2026/08', '2026/09', '2026/10', '2026/11', '2026/12'].map(m => 'x/games/' + m); expect(monthsToFetch(u, new Date('2026-12-22T00:00:00Z'), ['2026/10']).map(x => x.slice(-7))).toEqual(['2026/12', '2026/11', '2026/09']); });
});
describe('motor', () => {
  it('passa la puntuació al punt de vista blanc i ordena variants', async () => {
    const sent: string[] = [], e: Engine = new Engine(s => { sent.push(s); if (s.startsWith('go')) queueMicrotask(() => e.feed('info depth 9 multipv 1 score cp 50 nodes 1 pv e7e5 g1f3\ninfo depth 9 multipv 2 score mate -3 nodes 1 pv a7a6\nbestmove e7e5')); });
    expect(await e.evaluate('8/8/8/8/8/8/8/8 b - - 0 1', 10, 2)).toEqual([{ cp: -50, pv: ['e7e5', 'g1f3'] }, { mate: 3, pv: ['a7a6'] }]); expect(sent[0]).toContain('MultiPV value 2');
  });
});
describe('anàlisi i exercicis', () => {
  it('troba g4 com a error greu i en fa un exercici', async () => {
    const ev = async (fen: string, _n: number, k: number): Promise<Line[]> => {
      if (fen.includes('5PP1') || fen.includes('6P1/5P2')) return [{ mate: -1, pv: ['d8h4'] }];
      if (k === 3) return [{ cp: -30, pv: ['e2e4'] }, { cp: -40, pv: ['d2d3'] }, { cp: -300, pv: ['a2a3'] }];
      return [{ cp: -30, pv: [fen.includes(' w ') ? 'e2e4' : 'e7e5'] }];
    };
    const [g] = fromPgn(PGN, 'jo'), a = await analyse(g, ev), m = a.mistakes.at(-1)!;
    expect(m).toMatchObject({ played: 'g2g4', sev: 'greu', kind: 'mat-permes', spent: 4, clock: 179, solutions: ['e2e4', 'd2d3'] });
    expect(makeCards(g, a, '2026-12-22')[0]).toMatchObject({ id: `${g.id}:2`, box: 0, solutions: ['e2e4', 'd2d3'] });
  });
  it('tots els exercicis d’exemple són jugables', () => { for (const c of demo.cards as Card[]) { for (const s of c.solutions) expect(playUci(new Chess(c.fen), s)).toBeTruthy(); expect(c.solutions).not.toContain(c.played); expect(c.solutions.length).toBeGreaterThan(0); } });
});
describe('repetició espaiada', () => {
  it('allarga intervals i torna a començar en fallar', () => {
    let c = card({}); c = review(c, true, '2026-12-30'); expect([c.box, c.due]).toEqual([1, '2026-12-31']); c = review(c, true, c.due); expect([c.box, c.due]).toEqual([2, '2027-01-03']);
    c = review(c, false, c.due); expect([c.box, c.due]).toEqual([0, '2027-01-03']);
  });
  it('prioritza repassos i després el punt feble', () => { const l = [card({ id: 'nou' }), card({ id: 'feble', kind: 'penjada' }), card({ id: 'repàs', seen: 1 }), card({ id: 'futur', due: '2027-01-01' })]; expect(session(l, '2026-12-22', 9, c => c.kind === 'penjada').map(c => c.id)).toEqual(['repàs', 'feble', 'nou']); });
  it('compta la ratxa', () => { expect(streak(['2026-12-20', '2026-12-21'], '2026-12-22')).toBe(2); expect(streak(['2026-12-19'], '2026-12-22')).toBe(0); expect(addDays('2026-03-28', 2)).toBe('2026-03-30'); });
});
describe('diagnòstic', () => {
  const an = new Map((demo.analyses as unknown as Analysis[]).map(a => [a.id, a])), games = demo.games as Game[];
  it('no diu res sense prou partides', () => expect(diagnose(games.slice(0, 4), an)).toEqual([]));
  it('ordena per cost i enllaça partides reals', () => { const w = diagnose(games, an); expect(w.length).toBeGreaterThan(0); expect([...w].sort((a, b) => b.cost - a.cost)).toEqual(w); for (const x of w) for (const r of x.refs) expect(games.some(g => g.id === r.game)).toBe(true); });
});
