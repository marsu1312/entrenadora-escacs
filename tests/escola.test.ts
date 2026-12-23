import { readFileSync } from 'node:fs';
import { Chess } from 'chess.js';
import { describe, expect, it } from 'vitest';
import { CURSOS } from '../src/cursos.ts';
import { apren, domini, passos, pendents, quantes, repassa, seguent, type Memoria } from '../src/domini.ts';
import { LLICONS } from '../src/escola.ts';
import { FINALS } from '../src/finals.ts';
import { LINIES } from '../src/linies.ts';
const set = (p: string) => { if (p.includes('/')) return new Chess(p); const c = new Chess(); for (const s of p.split(' ').filter(Boolean)) c.move(s); return c; };
const fletxes = (g: Chess, m: string[] = [], on = '') => { const r = new Set<string>(); for (const x of m) if (x.length > 2) { const f = x.slice(0, 2); expect.soft(!!g.get(f as any) || r.has(f), `${x} a ${on}`).toBe(true); r.add(x.slice(2)); } };
const temes = JSON.parse(readFileSync('src/problemes.json', 'utf8')).temes as string[];
describe.each(LLICONS.map(l => [l.id, l] as const))('escola %s', (_, l) => {
  it('posicions legals, fletxes i respostes correctes', () => {
    for (const f of l.fitxes) fletxes(set(f.pos), f.marks, f.t);
    for (const p of l.proves) { const g = set(p.pos); expect(!!p.ok !== !!p.opts, p.q).toBe(true); if (p.ok) { expect(g.turn(), p.q).toBe((p.side ?? 'white')[0]); for (const o of p.ok) expect(new Chess(g.fen()).move(o).san).toBe(o); g.move(p.ok[0]); } else expect(p.opts![p.good!]).toBeTruthy(); fletxes(g, p.marks, p.q); }
  });
  it('la pràctica existeix', () => { l.temes?.forEach(t => expect(temes).toContain(t)); if (l.final) expect(FINALS.some(f => f.id === l.final)).toBe(true); if (l.joc) new Chess(l.joc.fen); });
});
describe.each(CURSOS.map(c => [c.id, c] as const))('variants %s', (_, c) => {
  it('legals, explicades i acabades', () => { expect(quantes(c)).toBe(4); expect(LINIES[c.id].mig.final).toBeTruthy(); for (let k = 1; k < 4; k++) { const g = new Chess(), p = passos(c, k); p.forEach(([s]) => expect(g.move(s).san).toBe(s)); expect(p.filter((x, i) => i % 2 === (c.side === 'white' ? 0 : 1) && x[1]).length).toBeGreaterThan(2); } });
});
describe('memòria', () => {
  const t = '2026-12-23';
  it('després d’aprendre, torna l’endemà i cada vegada més tard', () => { const m: Memoria = {}; apren(m, 'l:doble', t); expect(pendents(m, {}, t)).toEqual([]); expect(pendents(m, {}, '2026-12-24')).toEqual(['l:doble']); repassa(m, 'l:doble', true, '2026-12-24'); const a = m['l:doble'].due; repassa(m, 'l:doble', true, a); expect(m['l:doble'].due > a).toBe(true); expect(m['l:doble'].box).toBe(2); });
  it('un error torna l’endemà i no s’encalla avui', () => { const m: Memoria = { 'l:doble': { box: 3, due: t, seen: 4 } }; repassa(m, 'l:doble', false, t); expect(m['l:doble']).toMatchObject({ box: 0, due: '2026-12-24' }); });
  it('inclou les obertures fetes abans i ignora claus desconegudes', () => expect(pendents({ 'v:res:1': { box: 0, due: t, seen: 1 } }, { siciliana: 1 }, t)).toEqual(['v:siciliana:0']));
  it('només és dominada quan totes les línies aguanten', () => { const c = CURSOS[0], m: Memoria = {}; expect(domini(m, c, true).nom).toBe('Començada'); for (let k = 0; k < 4; k++) m[`v:${c.id}:${k}`] = { box: k ? 3 : 2, due: t, seen: 1 }; expect(domini(m, c, true).nom).toBe('Apresa'); m[`v:${c.id}:0`].box = 3; expect(domini(m, c, true).nom).toBe('Dominada'); });
  it('recomana segons el punt feble i després per ordre', () => { expect(seguent({}, ['mats'])?.l.id).toBe('mats'); expect(seguent({}, [])?.l.id).toBe('valor'); expect(seguent(Object.fromEntries(LLICONS.map(l => [`l:${l.id}`, { box: 1, due: t, seen: 1 }])), ['mats'])).toBeUndefined(); });
});
