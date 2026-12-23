import { describe, expect, it } from 'vitest';
import { acabat, actualitza, barreja, compon, marca, type Opcions } from '../src/pla.ts';
import type { DayPlan, Extra } from '../src/types.ts';
const x = (type: Extra['type'], id = type as string): Extra => ({ type, id, name: id, done: false }), tot: Opcions = { repas: x('repas'), apren: x('escola'), practica: x('final'), review: 'g' };
const suma = (min: 10 | 20 | 30, c: ReturnType<typeof compon>) => c.exercicis + (c.review ? 5 : 0) + c.extras.reduce((s, e) => s + e.min!, 0) + (min === 10 ? 0 : 2);
const pla = (min: 10 | 20 | 30, dia = 1): DayPlan => { const c = compon(min, dia, tot); return { date: 'd', min, target: c.exercicis, done: 0, review: c.review, reviewed: false, habit: '', habitDone: false, complete: false, extras: c.extras }; };
describe('pla diari', () => {
  it('sempre dura el que diu, hi hagi el que hi hagi', () => { for (const min of [10, 20, 30] as const) for (let d = 0; d < 6; d++) for (const o of [tot, { ...tot, repas: undefined }, { ...tot, review: undefined }, { ...tot, repas: undefined, review: undefined }, { ...tot, molts: true }]) expect(suma(min, compon(min, d, o)), `${min} dia ${d} ${JSON.stringify(o)}`).toBe(min); });
  it('el de 30 té repàs, lliçó i pràctica cada dia', () => expect(compon(30, 0, tot).extras.map(e => e.type)).toEqual(['repas', 'escola', 'final']));
  it('el de 20 va alternant', () => expect([0, 1, 2].map(d => compon(20, d, tot).extras[0].type)).toEqual(['repas', 'escola', 'final']));
  it('el de 10 també repassa alguns dies', () => expect([0, 1].map(d => compon(10, d, tot).extras.length)).toEqual([0, 1]));
  it('al de 30, una altra lliçó només ocupa el lloc de la lliçó', () => { const p = pla(30); expect(marca(p, { ...x('llico', 'colle'), done: true })).toBe(true); expect(p.extras.map(e => [e.type, e.done])).toEqual([['repas', false], ['llico', true], ['final', false]]); expect(marca(p, { ...x('escola', 'l:valor'), done: true })).toBe(false); });
  it('al de 20, qualsevol lliçó val', () => { const p = pla(20, 2); expect(marca(p, { ...x('escola', 'l:valor'), done: true })).toBe(true); expect(p.extras[0].done).toBe(true); });
  it('canviar de durada conserva el que és fet', () => expect(barreja([{ ...x('llico'), done: true }], compon(30, 0, tot).extras).map(e => e.type)).toEqual(['llico', 'repas', 'final']));
  it('només s’acaba quan tot és fet', () => { const p = pla(30); Object.assign(p, { done: p.target, reviewed: true, habitDone: true }); expect(acabat(p)).toBe(false); p.extras.forEach(e => (e.done = true)); expect(acabat(p)).toBe(true); });
  it('llegeix els plans d’abans', () => { expect(actualitza({ date: 'd', short: true })).toMatchObject({ min: 10, extras: [] }); expect(actualitza({ date: 'd', extra: x('final') })).toMatchObject({ min: 20, extras: [{ type: 'final', min: 5 }] }); expect(actualitza(null)).toBeNull(); });
});
