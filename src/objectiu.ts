import { control, temps } from './core.ts';
import type { Analysis, Game, Kind } from './types.ts';
/** Comprova l'objectiu del dia amb una partida jugada després. Torna null si l'app no ho pot saber. */
const TIPUS: Record<string, [Kind[], string, string]> = {
  penjades: [['penjada'], 'cap peça mal defensada', 'peces mal defensades'], 'tactica-permesa': [['tactica-permesa'], 'cap combinació permesa', 'combinacions permeses'],
  'tactica-no-vista': [['tactica-no-vista'], 'no se t’ha escapat material', 'vegades se t’ha escapat material'], mats: [['mat-permes', 'mat-no-vist'], 'cap mat permès ni perdut', 'mats permesos o perduts'],
};
const sans = (g: Game) => g.pgn.replace(/^\[.*\]\s*$/gm, '').replace(/\{[^}]*\}/g, ' ').replace(/\d+\.+/g, ' ').split(/\s+/).filter(x => /^(O-O|[KQRBNa-h])/.test(x)).filter((_, i) => i % 2 === (g.color === 'white' ? 0 : 1));
export const comprovable = (id?: string) => !!id && (id in TIPUS || ['posicio-rei', 'fase-obertura', 'rellotge', 'impuls'].includes(id));
export function comprova(id: string | undefined, g: Game, a: Analysis): { ok: boolean; text: string } | null {
  const s = sans(g); if (!comprovable(id) || s.length < 10) return null; const t = TIPUS[id!];
  if (t) { const n = a.mistakes.filter(m => m.sev !== 'imprecisio' && t[0].includes(m.kind)).length; return { ok: !n, text: n ? `${n} ${n === 1 ? t[2].replace(/^peces mal defensades/, 'peça mal defensada').replace(/^combinacions permeses/, 'combinació permesa').replace(/^vegades/, 'vegada').replace(/^mats permesos o perduts/, 'mat permès o perdut') : t[2]}` : t[1] }; }
  if (id === 'posicio-rei' || id === 'fase-obertura') { const i = s.findIndex(x => x.startsWith('O-O')); return { ok: i >= 0 && i < 10, text: i < 0 ? 'no has enrocat' : `has enrocat a la jugada ${i + 1}` }; }
  const tc = control(g.timeControl), l = temps(g); if (!tc || !l.length) return null;
  if (id === 'rellotge') { const x = l.find(y => y.ply >= 38); if (!x) return null; const p = Math.round((x.clock / tc.base) * 100); return { ok: p >= 50, text: `a la jugada 20 et quedava el ${p} % del temps` }; }
  const e = new Set(a.mistakes.filter(m => m.sev !== 'imprecisio').map(m => m.ply)), n = l.filter(x => e.has(x.ply) && x.clock >= tc.base * 0.1 && x.spent <= Math.max(2, tc.base * 0.01)).length;
  return { ok: !n, text: n ? `${n} ${n === 1 ? 'error' : 'errors'} jugant en pocs segons` : 'cap error per anar massa de pressa' };
}
