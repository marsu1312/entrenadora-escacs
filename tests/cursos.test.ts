import { describe, expect, it } from 'vitest';
import { Chess } from 'chess.js';
import { courseOf, CURSOS, firstMoves, nextCourse, type Mark } from '../src/cursos.ts';
const play = (l: string[]) => { const c = new Chess(); for (const s of l) c.move(s); return c; };

describe.each(CURSOS.map(c => [c.id, c] as const))('lliçó %s', (_, c) => {
  it('línia legal i amb pista i motiu a les jugades pròpies', () => { play(c.steps.map(s => s[0])); c.steps.forEach((s, i) => { if (i % 2 === (c.side === 'white' ? 0 : 1)) expect(s[2], s[0]).toBeTruthy(); }); });
  it('totes les fletxes surten d’una peça', () => {
    const ok = (g: Chess, m: Mark[]) => { const reached = new Set<string>(); for (const x of m) if (x.length > 2) { const f = x.slice(0, 2); expect.soft(!!g.get(f as any) || reached.has(f), `${x} a ${m}`).toBe(true); reached.add(x.slice(2, 4)); } };
    const all = c.steps.map(s => s[0]); ok(play(all.slice(0, c.view ?? all.length)), c.marks); [...c.plans, ...c.care].forEach(p => ok(play(all.slice(0, p.view ?? all.length)), p.marks));
    for (const q of c.quiz) { const g = play(q.line.split(' ')); if (q.ok) g.move(q.ok[0]); ok(g, q.marks ?? []); }
  });
  it('reptes legals, amb resposta i del color que toca', () => { expect(c.quiz.length).toBe(3); for (const q of c.quiz) { const g = play(q.line.split(' ')); expect(!!q.ok !== !!q.opts).toBe(true); if (q.ok) { expect(g.turn()).toBe(c.side[0]); for (const s of q.ok) new Chess(g.fen()).move(s); } else expect(q.opts![q.good!]).toBeTruthy(); } });
});
describe('quina obertura jugues', () => {
  const g = (slug: string, moves: string, color: 'white' | 'black') => ({ color, opening: 'Queens Pawn Opening', pgn: `[Event "x"]\n[ECOUrl "https://www.chess.com/openings/${slug}"]\n\n${moves} 1-0` });
  it('llegeix les jugades amb rellotges', () => expect(firstMoves('[A "b"]\n\n1. d4 {[%clk 0:10:00]} 1... d5 {[%clk 0:09:58]} 2. Bf4 {[%clk 0:09:50]} 1-0', 'white')).toBe('d4 Bf4 '));
  it('proposa la lliçó pendent que més jugues', () => { const s = g('Sicilian-Defense', '1. e4 c5', 'black'), l = g('London-System', '1. d4 d5 2. Bf4', 'white'); expect(nextCourse([l, s, s], {})?.id).toBe('siciliana'); expect(nextCourse([l, s, s], { siciliana: 1 })?.id).toBe('londres'); expect(nextCourse([s], { siciliana: 1 })).toBeUndefined(); });
  it('la reconeix pel nom o per les jugades', () => {
    expect(courseOf(g('Sicilian-Defense-Open', '1. e4 c5', 'black'))?.id).toBe('siciliana'); expect(courseOf(g('Sicilian-Defense-Open', '1. e4 c5', 'white'))).toBeUndefined();
    expect(courseOf(g('Queens-Pawn-Opening-Accelerated-London-System', '1. d4 d5 2. Bf4', 'white'))?.id).toBe('londres'); expect(courseOf(g('Queens-Pawn-Opening', '1. d4 d5 2. Nf3 Nf6 3. Bf4', 'white'))?.id).toBe('londres');
    expect(courseOf(g('Queens-Pawn-Opening-Zukertort', '1. d4 d5 2. Nf3 Nf6 3. e3 e6 4. Bd3 c5 5. c3 Nc6', 'white'))?.id).toBe('colle'); expect(courseOf(g('Queens-Pawn-Opening', '1. d4 d5 2. Nc3 Nf6', 'white'))).toBeUndefined();
    expect(courseOf(g('Queens-Gambit-Declined', '1. d4 d5 2. c4 e6', 'black'))?.id).toBe('gambit-refusat'); expect(courseOf(g('Queens-Gambit-Accepted', '1. d4 d5 2. c4 dxc4', 'black'))).toBeUndefined(); expect(courseOf(g('Kings-Indian-Defense', '1. d4 Nf6', 'black'))?.id).toBe('india-rei');
  });
});
