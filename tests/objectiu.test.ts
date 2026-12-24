import { describe, expect, it } from 'vitest';
import { comprova } from '../src/objectiu.ts';
import { compta } from '../src/pla.ts';
import type { Analysis, DayPlan, Game } from '../src/types.ts';
const SAN = 'e4 e5 Nf3 Nc6 Bc4 Bc5 O-O Nf6 d3 d6 c3 O-O a4 a6 h3 h6 Re1 Re8 Nbd2 Be6 Bb3 Qd7 Nf1 Rad8 Ng3 d5 Qc2 Ba7 Be3 Bxe3 Rxe3 d4 cxd4 exd4 Re2 Bxb3 Qxb3 Rb8 Rae1 b5'.split(' ');
const g = (o: Partial<Game> = {}): Game => ({ id: 'a', url: '', endTime: 1, timeClass: 'rapid', timeControl: '600', color: 'white', rating: 1, opp: 'r', oppRating: 1, result: 'win', reason: '', opening: '', pgn: '[A "O-O"]\n\n' + SAN.map((s, i) => `${(i >> 1) + 1}${i % 2 ? '...' : '.'} ${s} {[%clk 0:0${9 - Math.floor(i / 8)}:30]}`).join(' ') + ' 1-0', ...o });
const a = (m: any[] = []): Analysis => ({ id: 'a', win: [], mistakes: m, moves: {} as any, loss: {} as any });
const pla = (o: Partial<DayPlan>): DayPlan => ({ date: 'd', min: 20, target: 8, done: 0, review: 'x', reviewed: false, habit: '', habitDone: false, complete: false, extras: [{ type: 'final', id: 'f', name: '', done: false }], ...o });
describe('objectiu del dia', () => {
  it('mira quan has enrocat, amb cada color', () => { expect(comprova('fase-obertura', g(), a())).toEqual({ ok: true, text: 'has enrocat a la jugada 4' }); expect(comprova('posicio-rei', g({ color: 'black' }), a())!.text).toBe('has enrocat a la jugada 6'); });
  it('compta els errors del tipus que toca', () => { expect(comprova('penjades', g(), a())!.ok).toBe(true); expect(comprova('penjades', g(), a([{ kind: 'penjada', sev: 'greu', ply: 4 }, { kind: 'penjada', sev: 'imprecisio', ply: 6 }]))).toEqual({ ok: false, text: '1 peça mal defensada' }); });
  it('mira el rellotge a la jugada 20', () => expect(comprova('rellotge', g(), a())).toEqual({ ok: true, text: 'a la jugada 20 et quedava el 55 % del temps' }));
  it('el que no pot saber no ho diu', () => { expect(comprova('posicio-canvi', g(), a())).toBeNull(); expect(comprova(undefined, g(), a())).toBeNull(); expect(comprova('penjades', g({ pgn: '1. e4 e5 1-0' }), a())).toBeNull(); });
});
describe('dies que compten', () => {
  it('calen els exercicis i una activitat més', () => { expect(compta(pla({ done: 8 }))).toBe(false); expect(compta(pla({ reviewed: true }))).toBe(false); expect(compta(pla({ done: 8, reviewed: true }))).toBe(true); });
  it('l’objectiu sol no hi compta', () => expect(compta(pla({ done: 8, habitDone: true }))).toBe(false));
  it('sense exercicis ni activitats no compta', () => expect(compta(pla({ target: 0, review: undefined, extras: [] }))).toBe(false));
});
