import { describe, expect, it } from 'vitest';
import { Chess } from 'chess.js';
import { achieves, detail, lines, loose, pass, threatText, threats } from '../src/explica.ts';
import type { Analysis, Mistake } from '../src/types.ts';
import demo from '../src/demo.json';
const all = (demo.analyses as unknown as Analysis[]).flatMap(a => a.mistakes);
const say = (fen: string, san: string) => achieves(new Chess(fen).move(san)).map(x => x.t).join('; ');
const by = (played: string, f: string) => all.find(m => m.played === played && m.fen.startsWith(f))!;

describe('què aconsegueix una jugada', () => {
  it('forquilla de cavall', () => expect(say('4k3/8/1r3r2/8/8/2N5/8/4K3 w - - 0 1', 'Nd5')).toContain('ataca alhora la torre de b6 i la torre de f6'));
  it('no diu que ataca si la peça es pot capturar gratis', () => expect(say('4k3/8/1r2pr2/8/8/2N5/8/4K3 w - - 0 1', 'Nd5')).not.toContain('ataca'));
  it('captura sense defensa', () => { expect(say('4k3/8/8/3r4/8/2N5/8/4K3 w - - 0 1', 'Nxd5')).toContain('que estava sense defensar'); expect(say('4k3/8/4p3/3r4/8/2N5/8/4K3 w - - 0 1', 'Nxd5')).not.toContain('sense defensar'); });
  it('peça en perill', () => { const c = new Chess('4k3/8/8/3p4/4N3/8/8/4K3 w - - 0 1'); expect(loose(c, { square: 'e4', type: 'n', color: 'w' })).toBe(true); });
});
describe('explicació completa', () => {
  it('cap error es queda sense motiu ni consell, i el català és correcte', () => {
    for (const m of all) { const d = detail(m), t = [d.lead, ...d.bad, ...d.good, d.tip].join(' '); expect(d.good.length).toBeGreaterThan(0); if (m.kind !== 'posicio') expect(d.tip).toBeTruthy(); expect(t).not.toMatch(/undefined|NaN|estavan|atacata|\bde (una|igualada)\b/); }
  });
  it('les variants comencen amb la jugada feta i la millor', () => { for (const m of all) { const l = lines(m); expect(l.bad[0].lan).toBe(m.played); expect(l.good[0].lan).toBe(m.best); } });
  it('explica un error de posició amb fets', () => { const d = detail(by('f1c4', 'r3k1nr')); expect(d.lead).toContain('de guanyada (90\u00a0%) a igualada (51\u00a0%)'); expect(d.bad.join()).toContain('No resol el perill sobre el peó de c2'); expect(d.good.join()).toContain('enroca'); });
  it('veu que la bona defensa la casella d’entrada', () => expect(detail(by('h4c4', '4r1k1')).good[0]).toBe('Controla h7, la casella on el rival entra amb Dh7+ a la partida.'));
  it('no presenta una recaptura com a prevenció', () => expect(detail(by('f2f4', 'r2q1rk1')).good.join()).not.toContain('Impedeix'));
});
describe('amenaces', () => {
  it('no passa el torn si hi ha escac', () => { expect(pass('4k3/8/8/8/8/8/4r3/4K3 w - - 0 1')).toBeNull(); expect(pass('4k3/8/8/8/8/8/8/R3K3 w - - 0 1')).toContain(' b '); });
  it('només parla de material o mat', () => { const f = '4k3/8/8/3q4/8/2N5/8/4K3 w - - 0 1'; expect(threatText(f, { cp: 500, pv: ['c3d5', 'e8d7'] })).toEqual({ san: 'Cxd5', what: ', per guanyar 9 punts de material' }); expect(threatText(f, { cp: 10, pv: ['e1e2', 'e8d7'] })).toBeNull(); expect(threatText(f, { mate: -2, pv: ['e1e2'] })).toBeNull(); });
  it('demana les dues posicions', async () => { const seen: string[] = []; await threats(by('f1c4', 'r3k1nr'), async f => { seen.push(f); return [{ cp: 0, pv: [] }]; }); expect(seen.length).toBeGreaterThan(0); });
});
