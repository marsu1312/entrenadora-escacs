import { describe, expect, it } from 'vitest';
import { Chess } from 'chess.js';
import { accepts, extend, onlyMove, positionAt } from '../src/combinacio.ts';
import { adjust, choose, FOCUS, startLevel, TEMA, toCard, type Base } from '../src/problemes.ts';
import { pick, strength, verdict } from '../src/rival.ts';
import { deviations, extraType } from '../src/obertures.ts';
import { compare, mainReason, monday, week } from '../src/setmana.ts';
import { FINALS } from '../src/finals.ts';
import { Engine } from '../src/engine.ts';
import { addDays, dayStr } from '../src/core.ts';
import type { Analysis, Game } from '../src/types.ts';
import demo from '../src/demo.json';
import raw from '../src/problemes.json';
const base = raw as unknown as Base, games = demo.games as Game[], an = new Map((demo.analyses as unknown as Analysis[]).map(a => [a.id, a]));

describe('combinacions', () => {
  it('només continua amb jugada única', () => { expect(onlyMove([{ cp: 300, pv: ['a'] }, { cp: 0, pv: ['b'] }], true)).toBe('a'); expect(onlyMove([{ cp: 300, pv: ['a'] }, { cp: 280, pv: ['b'] }], true)).toBeNull(); expect(onlyMove([{ mate: -2, pv: ['a'] }, { cp: -900, pv: ['b'] }], false)).toBe('a'); expect(onlyMove([{ mate: 2, pv: ['a'] }, { mate: 4, pv: ['b'] }], true)).toBeNull(); });
  it('s’atura al mat', async () => { const f = '6k1/5ppp/8/8/8/8/8/R3K3 w - - 0 1'; expect(await extend({ fen: f, solutions: ['a1a8'] }, async () => { throw new Error('no cal'); })).toEqual([]); });
  it('encadena resposta i jugada', async () => {
    const f = '6k1/5ppp/8/8/8/8/R7/4K3 w - - 0 1', s = await extend({ fen: f, solutions: ['e1d1'] }, async (_f, _n, k) => (k === 1 ? [{ cp: 0, pv: ['g8h8'] }] : [{ mate: 1, pv: ['a2a8'] }, { cp: 0, pv: ['a2a3'] }]));
    expect(s).toEqual([{ reply: 'g8h8', solutions: ['a2a8'] }]); const c = { fen: f, solutions: ['e1d1'], steps: s }; expect(positionAt(c, 1).last).toBe('g8h8'); expect(accepts(c, 1, 'a2a8')).toBe(true); expect(accepts(c, 1, 'a2a3')).toBe(false);
  });
  it('accepta un altre mat', () => expect(accepts({ fen: '6k1/5ppp/8/8/8/8/8/RR2K3 w - - 0 1', solutions: ['a1a8'] }, 0, 'b1b8')).toBe(true));
});
describe('problemes públics', () => {
  it('tots són legals de principi a fi i tenen tema en català', () => { for (const p of base.llista) { const c = toCard(base, p, '2026-01-01'); expect(c.line.length).toBe(p[2].split(' ').length - 1); expect(c.text).not.toContain('undefined'); expect(c.steps!.length * 2 + 1).toBe(c.line.length); } });
  it('tria per nivell i tema, sense repetir', () => { const l = choose(base, 1200, new Set(), 9, FOCUS.mats, 'x'); expect(l).toHaveLength(9); expect(l.every(p => Math.abs(p[3] - 1200) < 400)).toBe(true); expect(l.filter(p => p[4].some(t => FOCUS.mats.includes(base.temes[t]))).length).toBeGreaterThanOrEqual(6); const m = choose(base, 1200, new Set(l.map(p => p[0])), 9, FOCUS.mats, 'x'); expect(m.some(p => l.includes(p))).toBe(false); expect(choose(base, 1200, new Set(), 9, FOCUS.mats, 'x')).toEqual(l); });
  it('els temes de reforç existeixen', () => { for (const t of Object.values(FOCUS).flat()) { expect(base.temes).toContain(t); expect(TEMA[t]).toBeTruthy(); } });
  it('ajusta el nivell', () => { expect(startLevel(0)).toBe(1000); expect(adjust(1200, 1200, true, 0)).toBe(1224); expect(adjust(1200, 1200, false, 50)).toBe(1190); });
});
describe('rival', () => {
  const l = [{ cp: 50, pv: ['a'] }, { cp: 30, pv: ['b'] }, { cp: -900, pv: ['c'] }];
  it('al màxim tria la millor i a nivells baixos varia sense regalar-se', () => { expect(pick(l, true, 0)).toBe('a'); expect(pick(l, true, 100, () => 0.99)).toBe('b'); expect(pick(l, true, 100, () => 0)).toBe('a'); expect(strength('tu', 1200).t).toBe(100); });
  it('mira la puntuació de les negres', () => expect(pick([{ cp: -200, pv: ['a'] }, { cp: 500, pv: ['b'] }], false, 50, () => 0.9)).toBe('a'));
  it('valora el resultat', () => { expect(verdict('guanyar', 'draw', 99, 50).ok).toBe(false); expect(verdict('taules', 'draw', 50, 50).ok).toBe(true); expect(verdict('convertir', null, 70, 90)).toEqual({ ok: true, title: 'Has millorat la posició' }); expect(verdict('convertir', null, 70, 40).ok).toBe(false); });
  it('passa davant el que és urgent', async () => { const o: string[] = [], e: Engine = new Engine(s => { if (s.startsWith('position')) o.push(s.slice(13, 14)); if (s.startsWith('go')) setTimeout(() => e.feed('info multipv 1 score cp 1 nodes 1 pv a2a3\nbestmove a2a3')); }); await Promise.all([e.evaluate('1 w', 1, 1), e.evaluate('2 w', 1, 1), e.urgent('3 w', 1, 1)]); expect(o).toEqual(['1', '3', '2']); });
});
describe('finals', () => it('són posicions legals i úniques', () => { expect(new Set(FINALS.map(f => f.id)).size).toBe(FINALS.length); for (const f of FINALS) { const c = new Chess(f.fen), k = f.fen.includes(' w ') ? 'b' : 'w'; expect(c.isGameOver()).toBe(false); expect(c.isAttacked(c.findPiece({ type: 'k', color: k })[0], k === 'b' ? 'w' : 'b')).toBe(false); } }));
describe('obertures', () => it('porta de l’inici fins a la posició on et desvies', () => { const d = deviations(games, an); expect(d.length).toBeGreaterThan(0); for (const x of d) { const c = new Chess(); x.line.forEach(u => c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] })); expect(c.fen()).toBe(x.fen); } }));
describe('pràctica del dia', () => it('segueix el punt feble o alterna', () => { expect(extraType('fase-final', '2026-12-23', true, true)).toBe('final'); expect(extraType('obertura-white-X', '2026-12-23', true, true)).toBe('obertura'); expect(extraType('penjades', '2026-12-23', true, true)).not.toBe(extraType('penjades', '2026-12-24', true, true)); expect(extraType(undefined, '2026-12-23', false, true)).toBe('final'); }));
describe('setmana', () => {
  it('comença en dilluns', () => { expect(monday('2026-12-23')).toBe('2026-12-21'); expect(monday('2026-12-21')).toBe('2026-12-21'); expect(monday('2026-12-27')).toBe('2026-12-21'); });
  it('compta i només compara amb prou dades', () => {
    const now = new Date(2026, 11, 23, 12).getTime() / 1000, g = games.map((x, i) => ({ ...x, endTime: now - i * 86400 })), at = Array.from({ length: 20 }, (_, i) => ({ date: addDays('2026-12-14', i < 10 ? 0 : 7), card: 'x' + i, ok: i % 10 < (i < 10 ? 5 : 8) }));
    const a = week('2026-12-21', g, an, at, ['2026-12-22']), b = week('2026-12-14', g, an, at, []); expect(a.games).toBe(3); expect(b.games).toBe(7); expect(a.win + a.draw + a.loss).toBe(3); expect(compare(a, b).better.join()).toContain('del 50 % al 80 %'); expect(compare({ ...a, attempts: 4, analysed: 1, pace: {}, days: 0 }, b)).toEqual({ better: [], worse: [] });
  });
  it('el motiu dominant demana almenys 5 marques', () => { expect(mainReason({ a: 'novist' })).toBeNull(); expect(mainReason({ a: 'novist', b: 'novist', c: 'novist', d: 'pressa', e: 'calcul' })).toBe('novist'); });
});
void dayStr;
