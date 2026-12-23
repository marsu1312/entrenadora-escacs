import { describe, expect, it } from 'vitest';
import { Chess } from 'chess.js';
import { comment, goodMoves, obvious, rivalErrors } from '../src/comenta.ts';
import type { Line } from '../src/types.ts';
const mv = (f: string, s: string) => new Chess(f).move(s);
const fake = (r: Record<string, Line[]>) => async (f: string, _n: number, k: number) => (r[f] ?? [{ cp: 0, pv: [new Chess(f).moves({ verbose: true })[0].lan] }, { cp: 0, pv: [new Chess(f).moves({ verbose: true })[1]?.lan ?? ''] }]).slice(0, k);

describe('errors del rival', () => {
  it('els troba i diu si es van aprofitar, amb els dos colors', () => { expect(rivalErrors([50, 70, 72, 40, 45], true)).toEqual([]); expect(rivalErrors([50, 50, 70, 69], true)).toEqual([{ ply: 1, loss: 20, used: true }]); expect(rivalErrors([50, 50, 70, 55], true)[0].used).toBe(false); expect(rivalErrors([50, 30], false)).toEqual([{ ply: 0, loss: 20, used: null }]); });
});
describe('jugades bones', () => {
  it('descarta el que és obvi', () => { expect(obvious(mv('4k3/8/8/3q4/8/2N5/8/4K3 w - - 0 1', 'Nxd5'))).toBe(true); expect(obvious(mv('4k3/8/8/8/8/2N5/8/4K3 w - - 0 1', 'Nd5'))).toBe(false); });
  it('salvar una peça atacada per una de menys valor tampoc té mèrit', () => expect(obvious(mv('4k3/8/8/8/3p4/2N5/8/4K3 w - - 0 1', 'Nd5'))).toBe(true));
  it('només marca l’única bona, i es pot cancel·lar', async () => {
    const c = new Chess(); for (const s of 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d4 exd4 O-O'.split(' ')) c.move(s); const h = c.history({ verbose: true }), win = Array(h.length + 1).fill(55);
    const e = fake({ [h[8].before]: [{ cp: 200, pv: ['d2d4'] }, { cp: 0, pv: ['d2d3'] }], [h[10].before]: [{ cp: 60, pv: ['e1g1'] }, { cp: 50, pv: ['c3d4'] }] });
    expect((await goodMoves(h, win, true, e))!.map(x => x.ply)).toEqual([8]); expect(await goodMoves(h, win, true, e, () => false)).toBeNull();
  });
});
describe('comentari', () => {
  const F = '4k3/8/8/3p4/8/2N5/4P3/4K3 w - - 0 1';
  it('jugada única bona', async () => { const m = mv(F, 'Nxd5'), c = await comment(m, undefined, undefined, true, fake({ [F]: [{ cp: 400, pv: ['c3d5'] }, { cp: 50, pv: ['e1d2'] }] })); expect(c.lead).toContain('l’única bona: amb la segona opció, Rd2, la teva probabilitat'); expect(c.facts[0]).toContain('captura el peó de d5'); expect(c.better).toEqual([]); });
  it('error del rival: diu com aprofitar-ho i què vas fer', async () => {
    const m = mv(F, 'Ne4'), a = mv(m.after, 'Kd8'), c = await comment(m, undefined, a, false, fake({ [F]: [{ cp: 300, pv: ['c3d5'] }, { cp: 200, pv: ['e1d2'] }], [m.after]: [{ cp: 0, pv: ['d5e4', 'e1d2'] }] }));
    expect(c.lead).toContain('La posició del rival era'); expect(c.nextTitle).toBe('Com aprofitar-ho'); expect(c.next.join(' ')).toContain('dxe4 captura el cavall de e4'); expect(c.next.join(' ')).toContain('Tu vas jugar Rd8'); expect(c.better[0].san).toBe('Nxd5');
  });
  it('captura al pas', async () => { const m = mv('4k3/8/8/4Pp2/8/8/8/4K3 w - f6 0 1', 'exf6'); expect((await comment(m, undefined, undefined, true, fake({}))).facts[0]).toContain('captura al pas el peó de f5'); });
  it('mat i jugada forçada', async () => { const m = mv('6k1/5ppp/8/8/8/8/8/R3K3 w - - 0 1', 'Ra8#'); expect((await comment(m, undefined, undefined, true, fake({ [m.before]: [{ mate: 1, pv: ['a1a8'] }] }))).lead).toContain('Fa mat'); });
});
