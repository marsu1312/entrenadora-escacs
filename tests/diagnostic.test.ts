import { describe, expect, it } from 'vitest';
import { diagnose, mostra, separa, temps } from '../src/core.ts';
import { evolucio, MIN_EVO } from '../src/evolucio.ts';
import type { Analysis, Game, Kind, Mistake } from '../src/types.ts';
/** Partida de 40 jugades: cada jugada pròpia triga `t(i)` segons. */
const SAN = Array.from({ length: 20 }, (_, i) => (i % 2 ? ['Ng1', 'Ng8'] : ['Nf3', 'Nf6'])).flat();
const joc = (i: number, o: Partial<Game> = {}, t: (k: number) => number = () => 5): Game => { let w = 600; const pgn = '[A "x"]\n\n' + SAN.map((s, k) => { if (k % 2 === 0) w -= t(k); return `${(k >> 1) + 1}${k % 2 ? '...' : '.'} ${s} {[%clk 0:${Math.floor(w / 60)}:${w % 60}]}`; }).join(' ') + ' 1-0'; return { id: 'g' + i, url: '', endTime: 1e9 - i * 1e4, timeClass: 'rapid', timeControl: '600', color: 'white', rating: 900, opp: 'r', oppRating: 900, result: i % 2 ? 'win' : 'loss', reason: 'resigned', opening: 'X' + i, pgn, ...o }; };
const err = (ply: number, kind: Kind = 'posicio', o: Partial<Mistake> = {}): Mistake => ({ ply, fen: '', played: '', best: '', line: [], reply: [], loss: 25, before: 50, after: 25, sev: 'greu', kind, phase: 'mig joc', missedChance: false, text: '', theme: null, ...o });
const an = (g: Game[], f: (i: number) => Mistake[]) => new Map(g.map((x, i): [string, Analysis] => [x.id, { id: x.id, win: [50], mistakes: f(i), moves: { obertura: 8, 'mig joc': 12, final: 0 }, loss: { obertura: 0, 'mig joc': 0, final: 0 } }]));
const N = (n: number, f: (i: number) => Game = i => joc(i)) => Array.from({ length: n }, (_, i) => f(i));
describe('diagnòstic', () => {
  it('llegeix el temps de cada jugada pròpia', () => { const t = temps(joc(0, {}, k => (k === 20 ? 40 : 3))); expect(t.length).toBe(12); expect(t.find(x => x.ply === 20)!.spent).toBe(40); expect(t[0].spent).toBe(3); });
  it('no compta les recaptures', () => { const g = joc(1); g.pgn = g.pgn.replace('9... Ng8'.replace('9... Ng8', '9... Nf6'), '9... Nxe5').replace('10. Ng1', '10. Nxe5'); expect(temps(g).some(x => x.ply === 18)).toBe(false); });
  it('jugar sempre ràpid no és un punt feble si no es falla més', () => { const g = N(12, i => joc(i, {}, k => (k % 10 === 0 ? 20 : 1))), a = an(g, i => [err(18), err(20 + (i % 9) * 2)]); expect(diagnose(g, a).some(w => w.id === 'impuls')).toBe(false); });
  it('sí que ho és quan de pressa es falla molt més', () => { const g = N(12, i => joc(i, {}, k => (k % 4 === 0 ? 20 : 1))), w = diagnose(g, an(g, () => [err(18), err(22)])).find(x => x.id === 'impuls'); expect(w?.clar).toBe(true); expect(w!.stat).toContain('1 de cada 3 jugades'); });
  it('tres errors en una sola partida no són un patró', () => { const g = N(10); expect(diagnose(g, an(g, i => (i ? [] : [err(18, 'penjada'), err(20, 'penjada'), err(22, 'penjada')])))).toEqual([]); });
  it('només mira les últimes 20: un problema corregit desapareix', () => { const g = N(40); expect(diagnose(g, an(g, i => (i < 20 ? [] : [err(18, 'penjada')])))).toEqual([]); });
  it('no barreja ritmes si n’hi ha prou d’un', () => { const g = N(24, i => joc(i, i % 3 ? {} : { timeClass: 'blitz', timeControl: '180' })), m = mostra(g, an(g, () => [])); expect(m.ritme).toBe('ràpides'); expect(m.games.every(x => x.timeClass === 'rapid')).toBe(true); });
  it('separa proporcions', () => { expect(separa(30, 100, 10, 100)).toBeGreaterThan(3); expect(separa(1, 0, 1, 5)).toBe(0); });
});
describe('evolució', () => {
  it('no diu res amb poques partides', () => { const g = N(MIN_EVO - 1); expect(evolucio(g, an(g, () => [err(18)])).l).toEqual([]); });
  it('reconeix una millora gran', () => { const g = N(45), e = evolucio(g, an(g, i => (i < 15 ? [] : [err(18, 'penjada')]))); expect(e.l.find(x => x.id === 'penjades')).toMatchObject({ canvi: 'millor', ara: 0, abans: 1 }); });
  it('si tot es concentra en una partida dolenta no ho dona per canvi', () => { const g = N(30), e = evolucio(g, an(g, i => (i === 20 ? Array.from({ length: 9 }, (_, k) => err(16 + 2 * k, 'penjada')) : []))); expect(e.l.every(x => x.canvi === 'igual')).toBe(true); });
});
