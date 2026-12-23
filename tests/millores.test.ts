import { describe, expect, it } from 'vitest';
import { clue, refute } from '../src/comenta.ts';
import { diagnose, firstTries, THEMES } from '../src/core.ts';
import { themeOf } from '../src/explica.ts';
import { compare, week } from '../src/setmana.ts';
import type { Analysis, Game } from '../src/types.ts';
import demo from '../src/demo.json';
const games = demo.games as unknown as Game[], an = new Map((demo.analyses as unknown as Analysis[]).map(a => [a.id, a]));

describe('encert', () => { it('només compta el primer intent del dia', () => expect(firstTries([{ date: '1', card: 'a', ok: false }, { date: '1', card: 'a', ok: true }, { date: '1', card: 'b', ok: true }, { date: '2', card: 'a', ok: true }]).map(x => x.ok)).toEqual([false, true, true])); });
describe('errors de posició', () => {
  const all = [...an.values()].flatMap(a => a.mistakes);
  it('només classifica els de posició, i tots els tipus tenen consell', () => { for (const m of all) { const t = themeOf(m); if (m.kind !== 'posicio') expect(t).toBeNull(); else if (t) expect(THEMES[t]).toBeTruthy(); } expect(all.some(m => themeOf(m))).toBe(true); });
  it('al diagnòstic enllacen exercicis i partides reals', () => { for (const w of diagnose(games, an, themeOf).filter(x => x.id.startsWith('posicio-'))) expect(w.refs.every(r => an.has(r.game))).toBe(true); });
});
describe('setmana per ritmes', () => {
  const g = (id: string, day: number, timeClass: string, n: number) => { an2.set(id, { id, win: [], moves: {} as any, loss: {} as any, mistakes: Array(n).fill({ kind: 'penjada', sev: 'greu' }) as any }); return { ...games[0], id, timeClass, endTime: new Date(2026, 11, day, 12).getTime() / 1000 }; }, an2 = new Map<string, Analysis>();
  it('més bullet no sembla empitjorar', () => {
    const l = [...[1, 2, 3].map(i => g('a' + i, 15, 'rapid', 1)), ...[1, 2, 3].map(i => g('b' + i, 22, 'rapid', 1)), ...[1, 2, 3, 4].map(i => g('c' + i, 22, 'bullet', 6))], now = week('2026-12-21', l, an2, [], []), was = week('2026-12-14', l, an2, [], []);
    expect(now.blunders).toBeGreaterThan(3); expect(compare(now, was).worse).toEqual([]); expect(now.pace.bullet).toEqual({ n: 4, blunders: 6 }); expect(now.top[0]).toMatchObject({ id: 'penjades', n: 27 });
  });
});
describe('pistes i intents', () => {
  it('la primera pista diu què buscar', () => { expect(clue('6k1/5ppp/8/8/8/8/8/R3K3 w - - 0 1', 'a1a8')).toContain('mat'); expect(clue('4k3/8/8/3q4/8/2N5/8/4K3 w - - 0 1', 'c3d5')).toContain('captures'); });
  it('explica per què falla un intent', async () => { const F = '4k3/8/8/3p4/8/2N5/8/4K3 w - - 0 1'; expect(await refute(F, 'c3e4', async () => [{ cp: -300, pv: ['d5e4'] }])).toContain('El rival respondria dxe4: captura el cavall de e4'); expect(await refute(F, 'c3e4', async () => [{ mate: -2, pv: ['d5e4'] }])).toContain('mat en 2'); expect(await refute(F, 'c3e4', async () => [{ mate: 2, pv: ['d5e4'] }])).toContain('respondria'); });
});
