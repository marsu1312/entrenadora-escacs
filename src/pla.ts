import type { DayPlan, Extra, Prefs } from './types.ts';
/** Quines activitats formen el pla. Cada exercici compta un minut. */
export const MINUTS: Record<Prefs['plan'], 10 | 20 | 30> = { curt: 10, complet: 20, llarg: 30 };
export const EXPLICA: Record<Prefs['plan'], string> = {
  curt: 'Cinc exercicis i una partida teva per repassar. Alguns dies, en lloc de la partida, el repàs del que has après.',
  complet: 'Vuit exercicis, una partida teva per repassar i un objectiu. L’altra activitat va canviant: repàs, lliçó nova o pràctica d’obertures i finals.',
  llarg: 'Repàs del que has après, vuit exercicis, una lliçó nova, una partida teva per repassar, una pràctica d’obertures o finals i un objectiu. Si no hi ha repàs, fas dotze exercicis.',
};
export interface Opcions { repas?: Extra; molts?: boolean; apren?: Extra; practica?: Extra; review?: string }
const amb = (min: number, ...l: (Extra | undefined)[]) => l.filter((x): x is Extra => !!x).map(x => ({ ...x, min }));
export function compon(min: 10 | 20 | 30, dia: number, o: Opcions): { exercicis: number; review?: string; extras: Extra[] } {
  if (min === 10) {
    if (o.repas && (dia % 2 || !o.review)) return { exercicis: 5, extras: amb(5, o.repas) };
    return { exercicis: 5, review: o.review, extras: o.review ? [] : amb(5, o.apren ?? o.practica) };
  }
  if (min === 20) {
    const t = dia % 3, l = o.repas && (o.molts || t === 0) ? [o.repas, o.practica, o.apren] : t === 2 ? [o.practica, o.apren, o.repas] : [o.apren, o.practica, o.repas];
    return { exercicis: 8, review: o.review, extras: amb(5, ...l.filter(Boolean).slice(0, o.review ? 1 : 2)) };
  }
  return { exercicis: (o.repas ? 8 : 12) + (o.review ? 0 : 5), review: o.review, extras: [...amb(4, o.repas), ...amb(6, o.apren), ...amb(5, o.practica)] };
}
export const grup = (x: Extra) => (x.type === 'repas' ? 'repas' : x.type === 'escola' || x.type === 'llico' ? 'apren' : 'practica');
const net = (id: string) => id.replace(/^l:/, '');
/** Marca una activitat acabada. Una lliçó diferent de la proposada també val; al pla de 30 minuts, només en lloc d'una altra lliçó. */
export function marca(p: DayPlan, x: Extra): boolean {
  if (p.complete || p.extras.some(e => e.done && e.type === x.type && net(e.id) === net(x.id))) return false;
  const l = p.extras.filter(e => !e.done), e = l.find(e => e.type === x.type && net(e.id) === net(x.id)) ?? l.find(e => grup(e) === grup(x)) ?? (p.min < 30 ? l[0] : undefined);
  if (!e) return false; Object.assign(e, x, { done: true }); return true;
}
/** En canviar de durada, el que ja és fet es conserva. */
export const barreja = (fets: Extra[], nous: Extra[]) => [...fets, ...nous.filter(n => !fets.some(f => grup(f) === grup(n)))];
export const acabat = (p: DayPlan) => p.done >= p.target && (p.reviewed || !p.review) && p.extras.every(x => x.done) && (p.min === 10 || p.habitDone);
/** El dia compta per a la ratxa amb els exercicis i una activitat més; la resta del pla és extra. */
export const compta = (p: DayPlan) => { const o = [...(p.review ? [p.reviewed] : []), ...p.extras.map(x => x.done)]; return p.done >= p.target && (o.length ? o.some(Boolean) : p.target > 0); };
/** Plans desats per versions anteriors: una sola activitat i marca de pla curt. */
export function actualitza(p: any): DayPlan | null {
  if (!p) return null; const { extra, short, ...r } = p; return { ...r, min: r.min ?? (short ? 10 : 20), extras: r.extras ?? (extra ? [{ ...extra, min: 5 }] : []) };
}
