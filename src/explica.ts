import { Chess, type Color, type Move, type PieceSymbol, type Square } from 'chess.js';
import { catalan, follow, material, type Evaluate } from './core.ts';
import type { Line, Mistake } from './types.ts';

/** Explicació per a persones. Cada frase surt d'una comprovació al tauler o d'una variant del motor. */
export interface Detail { lead: string; bad: string[]; good: string[]; tip: string; theme: Theme | null }
/** Tipus d'error de posició, només si es pot comprovar al tauler. */
export type Theme = 'defensa' | 'rei' | 'desenvolupament' | 'passiva' | 'canvi' | 'final';
export const VAL: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };
const NAME: Record<PieceSymbol, string> = { p: 'el peó', n: 'el cavall', b: "l'alfil", r: 'la torre', q: 'la dama', k: 'el rei' };
const fem = (p: PieceSymbol) => p === 'r' || p === 'q';
const foe = (c: Color): Color => (c === 'w' ? 'b' : 'w');
export const pts = (n: number) => (n === 1 ? '1 punt' : `${n} punts`);
const de = (s: string) => (/^[aeiou]/.test(s) ? `d'${s}` : `de ${s}`);
/** Les dues raons de més pes; defensar o desenvolupar només es diu si no n'hi ha de més directes. */
export const top = (x: { k: string; t: string }[]) => { const main = x.filter(f => !/^(def|dev|file|king)/.test(f.k)); return [...main, ...x.filter(f => !main.includes(f))].slice(0, 2).map(f => f.t); };
export const and = (x: string[]) => (x.length < 2 ? x.join('') : `${x.slice(0, -1).join(', ')} i ${x.at(-1)}`);
/** Uneix raons senceres. */
export const also = (x: string[]) => x.map((t, i) => (i ? (x[i - 1].includes(', que') ? ', i a més ' : ' i, a més, ') : '') + t).join('');
interface Pc { square: Square; type: PieceSymbol; color: Color }
export const pieces = (c: Chess) => c.board().flat().filter((p): p is Pc => !!p);
export const at = (p: { type: PieceSymbol; square: Square }) => `${NAME[p.type]} de ${p.square}`;
const file = (s: string) => s.charCodeAt(0) - 97, rank = (s: string) => +s[1];

/** Atacada sense defensa, o atacada per una peça de menys valor. */
export function loose(c: Chess, p: Pc): boolean {
  if (p.type === 'k') return false;
  const a = c.attackers(p.square, foe(p.color)).map(s => VAL[c.get(s)!.type]); if (!a.length) return false;
  const min = Math.min(...a), defended = c.attackers(p.square, p.color).length > 0;
  return !defended || min < VAL[p.type];
}
function passed(c: Chess, s: Square, col: Color) {
  return !pieces(c).some(p => p.type === 'p' && p.color !== col && Math.abs(file(p.square) - file(s)) <= 1 && (col === 'w' ? rank(p.square) > rank(s) : rank(p.square) < rank(s)));
}
const homeMinors = (c: Chess, col: Color) => pieces(c).filter(p => p.color === col && (p.type === 'n' || p.type === 'b') && rank(p.square) === (col === 'w' ? 1 : 8)).length;
const heavy = (c: Chess) => pieces(c).filter(p => !'pk'.includes(p.type)).length;
const centre = (s: string) => Math.max(Math.abs(file(s) - 3.5), Math.abs(rank(s) - 4.5));

/** Què aconsegueix una jugada. La clau serveix per no lloar la bona per una cosa que també feia la dolenta. */
export function achieves(m: Move): { k: string; t: string }[] {
  const a = new Chess(m.before), b = new Chess(m.after), me = m.color, o: { k: string; t: string }[] = [], add = (k: string, t: string) => o.push({ k, t });
  if (b.isCheckmate()) return [{ k: 'mat', t: 'fa mat' }];
  const self: Pc = { ...b.get(m.to)!, square: m.to }, safe = !loose(b, self);
  if (m.captured) { const free = !m.isEnPassant() && !a.attackers(m.to, foe(me)).length; add('cap' + m.to, m.isEnPassant() ? `captura al pas el peó de ${m.to[0]}${m.from[1]}` : `captura ${NAME[m.captured]} de ${m.to}${free ? `, que estava sense defensar` : ''}`); }
  if (m.promotion) add('prom', `corona ${m.promotion === 'q' ? 'una dama' : 'una peça'}`);
  if (m.isKingsideCastle() || m.isQueensideCastle()) add('castle', 'enroca, posa el rei més segur i activa la torre');
  if (b.isCheck()) add('check', 'fa escac');
  if (safe) {
    const hits = pieces(b).filter(p => p.color !== me && p.type !== 'k' && b.attackers(p.square, me).includes(m.to) && !a.attackers(p.square, me).includes(m.from) && (VAL[p.type] > VAL[self.type] || !b.attackers(p.square, p.color).length));
    if (hits.length > 1) add('fork', `ataca alhora ${and(hits.map(at))}`); else if (hits.length) add('hit' + hits[0].square, `ataca ${at(hits[0])}`);
    const old: Pc = { type: m.piece, color: me, square: m.from };
    if (!m.captured && loose(a, old)) add('save' + m.from, `treu ${at(old)} d'una casella on estava ${fem(m.piece) ? 'atacada' : 'atacat'}`);
  }
  const saved = pieces(b).filter(p => p.color === me && p.square !== m.to && a.get(p.square)?.color === me && loose(a, p) && !loose(b, p));
  if (saved.length) add('def' + saved.map(p => p.square), `protegeix ${and(saved.map(at))}, que ${saved.length > 1 ? 'estaven' : 'estava'} en perill`);
  const end = heavy(b) <= 6, back = me === 'w' ? 1 : 8;
  if ((m.piece === 'n' || m.piece === 'b') && rank(m.from) === back && rank(m.to) !== back && !end) add('dev', `posa en joc ${NAME[m.piece]}, que encara era a la primera fila`);
  if (m.piece === 'r' && !m.captured && safe && file(m.from) !== file(m.to)) {
    const pawns = pieces(b).filter(p => p.type === 'p' && file(p.square) === file(m.to));
    if (!pawns.some(p => p.color === me)) add('file', `posa la torre a la columna ${m.to[0]}, ${pawns.length ? 'sense peons propis que la tapin' : 'que és oberta del tot'}`);
  }
  if (m.piece === 'r' && safe && rank(m.to) === (me === 'w' ? 7 : 2) && rank(m.from) !== rank(m.to)) add('seventh', 'entra amb la torre a la setena fila, darrere dels peons');
  if (m.piece === 'p' && !m.promotion && passed(b, m.to, me)) { const n = me === 'w' ? 8 - rank(m.to) : rank(m.to) - 1; if (n <= 4) add('pass', `avança un peó passat, ara a ${n} ${n === 1 ? 'casella' : 'caselles'} de coronar`); }
  if (m.piece === 'p' && !m.captured && ['d4', 'e4', 'd5', 'e5'].includes(m.to) && !end && safe) add('centre', 'guanya espai al centre');
  if (m.piece === 'k' && end && centre(m.to) < centre(m.from)) add('king', 'acosta el rei al centre, on és útil al final');
  return o;
}

const LEVEL: [number, string][] = [[90, 'guanyada'], [70, 'clarament millor'], [55, 'una mica millor'], [45, 'igualada'], [30, 'una mica pitjor'], [10, 'clarament pitjor'], [-1, 'gairebé perduda']];
export const level = (w: number) => LEVEL.find(([n]) => w >= n)![1];
function replay(fen: string, sans: string[]) { const c = new Chess(fen), o: Move[] = []; for (const s of sans) { try { o.push(c.move(s)); } catch { break; } } return o; }
export function lines(m: Mistake): { bad: Move[]; good: Move[] } {
  const c = new Chess(m.fen), p = c.move({ from: m.played.slice(0, 2), to: m.played.slice(2, 4), promotion: m.played[4] });
  return { bad: [p, ...replay(p.after, m.reply)], good: replay(m.fen, m.line) };
}

export function detail(m: Mistake): Detail {
  const { bad, good } = lines(m), p = bad[0], r = bad[1], g = good[0], me = p.color, a = new Chess(p.before), b = new Chess(p.after), sign = me === 'w' ? 1 : -1;
  const P = catalan(p.san), G = g ? catalan(g.san) : '', B: string[] = [], W: string[] = []; let tip = { 'tactica-no-vista': 'Mira primer els teus escacs i captures, encara que semblin estranys.', 'mat-no-vist': 'Amb el rei rival tancat, calcula tots els escacs, un per un.', 'mat-permes': 'Quan el teu rei té poques caselles, calcula tots els escacs del rival.' }[m.kind as string] ?? '';
  const mine = achieves(p), won = new Set(mine.map(x => x.k)), good1 = g ? achieves(g) : [];
  const change = level(m.before) === level(m.after) ? `La teva posició empitjora: del ${m.before}\u00a0% al ${m.after}\u00a0% de probabilitat de guanyar.` : `La teva posició passa ${de(level(m.before))} (${m.before}\u00a0%) a ${level(m.after)} (${m.after}\u00a0%).`;
  const lead = m.kind === 'posicio' ? change : m.text;

  // Què falla
  const T = new Set<Theme>();
  const self: Pc = { ...b.get(p.to)!, square: p.to }, told = m.kind === 'penjada' || m.kind === 'mat-permes';
  if (!told) {
    if (loose(b, self) && r?.to === p.to) { T.add('defensa'); B.push(`Hi poses ${NAME[self.type]} on el rival ${fem(self.type) ? 'la' : 'el'} pot capturar.`); tip ||= 'Abans de deixar anar la peça, mira qui controla la casella on va.'; }
    const left = pieces(b).filter(x => x.color === me && x.square !== p.to && loose(b, x) && !loose(a, x)), still = pieces(b).filter(x => x.color === me && x.square !== p.to && loose(b, x) && loose(a, x));
    if (left.length) { T.add('defensa'); B.push(`Deixa ${and(left.map(at))} sense prou defensa.`); tip ||= 'Quan moguis una peça, pregunta’t què estava defensant.'; }
    else if (still.length && still.some(x => r?.to === x.square)) { T.add('defensa'); B.push(`No resol el perill sobre ${and(still.filter(x => r.to === x.square).map(at))}.`); tip ||= 'Comença cada torn mirant quines peces teves estan atacades.'; }
  }
  if (r && !told && (m.kind !== 'tactica-no-vista' || r.captured || r.san.includes('+'))) {
    const f = top(achieves(r));
    B.push(f.length ? `El rival respon ${catalan(r.san)}: ${also(f)}.` : `La resposta que més et molesta és ${catalan(r.san)}.`);
    const then = bad[3]; if (then?.captured) B.push(`Tot seguit, ${catalan(then.san)}: ${also(top(achieves(then)))}.`);
    if (r.san.includes('+')) tip ||= 'Mira sempre quins escacs té el rival després de la teva jugada.';
  }
  const rights = (c: Chess) => { const x = c.getCastlingRights(me); return x.k || x.q; };
  if (rights(a) && !rights(b) && !won.has('castle')) { T.add('rei'); B.push('Perds el dret a enrocar, i el rei es queda al mig.'); tip ||= 'A l’obertura, enroca abans de començar operacions.'; }
  const king = pieces(b).find(x => x.color === me && x.type === 'k')!.square, backs = me === 'w' ? [1, 2] : [8, 7];
  if (p.piece === 'p' && !p.captured && heavy(b) > 6 && backs.includes(rank(king)) && centre(king) >= 2.5 && file(king) !== 3 && file(king) !== 4 && Math.abs(file(king) - file(p.from)) <= 1) { T.add('rei'); B.push('Mous un peó de davant del teu rei, i les caselles del voltant queden més febles.'); tip ||= 'No moguis els peons de davant del rei si no cal.'; }
  const home = homeMinors(b, me);
  if (m.phase === 'obertura' && !p.captured && home >= 2 && !'pk'.includes(p.piece) && !won.has('dev') && !won.has('castle')) { T.add('desenvolupament'); B.push(`Mous ${NAME[p.piece]} quan encara tens ${home} peces menors per desenvolupar.`); tip ||= 'A l’obertura, treu una peça nova a cada jugada sempre que puguis.'; }
  if (!'pk'.includes(p.piece)) {
    const free = (c: Chess, s: Square) => { const f = c.fen().split(' '); f[1] = me; f[3] = '-'; try { return new Chess(f.join(' ')).moves({ square: s, verbose: true }).length; } catch { return null; } };
    const n = free(b, p.to), was = free(a, p.from);
    if (n !== null && was !== null && n <= 3 && was - n >= 3) { T.add('passiva'); B.push(`${NAME[p.piece][0].toUpperCase() + NAME[p.piece].slice(1)} hi queda poc activ${fem(p.piece) ? 'a' : ''}: només té ${n} ${n === 1 ? 'jugada' : 'jugades'}, i abans en tenia ${was}.`); tip ||= 'Entre dues jugades semblants, tria la que dona més caselles a les teves peces.'; }
  }

  // Per què l'altra és millor
  const fresh = top(good1.filter(x => !won.has(x.k)));
  if (fresh.length) W.push(`${G} ${also(fresh)}.`);
  if (g && r && r.to !== p.to && !g.san.includes('+') && ['posicio', 'tactica-permesa', 'penjada'].includes(m.kind)) {
    const c = new Chess(g.after), R = catalan(r.san), enemy = c.get(r.from), guards = (x: Chess) => x.attackers(r.to, me).some(q => x.get(q)!.type !== 'k'), can = c.moves({ verbose: true }).some(x => x.from === r.from && x.to === r.to);
    if (r.from === g.to) W.push(`A més, elimina la peça que després jugaria ${R}.`);
    else if (enemy?.color === r.color && enemy.type === r.piece && !can) W.push(`Impedeix ${R}, la resposta que et fa mal a la partida.`);
    else if (can && !r.captured && guards(c) && !guards(a) && !guards(b)) W.unshift(`Controla ${r.to}, la casella on el rival entra amb ${R} a la partida.`);
  }
  const next = good[2]; // la continuació pròpia dins la variant
  if (next) { const f = top(achieves(next)); if (f.length) W.push(`La idea continua amb ${catalan(next.san)}${good[1] ? ` després de ${catalan(good[1].san)}` : ''}: ${also(f)}.`); }
  const quiet = (l: Move[]) => { let v = material(m.fen); l.forEach((x, i) => { const n = l[i + 1]; if (n ? !n.captured : !x.captured) v = material(x.after); }); return v * sign; };
  const diff = quiet(good) - quiet(bad), mate = good.some(x => x.san.includes('#')) || bad.some(x => x.san.includes('#'));
  if (diff >= 1 && !mate && m.kind === 'posicio') { W.push(`Comparant les dues variants, amb ${G} acabes amb ${pts(diff)} més de material.`); tip ||= 'Compta les captures fins al final abans de decidir.'; }
  if (m.kind === 'mat-permes' && G) W.unshift(`Amb ${G} no hi ha cap mat forçat.`);
  if (!W.length) W.push('No hi trobo cap motiu tàctic: la diferència és de posició. Compara les dues variants al tauler.');
  tip ||= { 'tactica-permesa': 'Busca la resposta més molesta del rival abans de moure.', penjada: 'Abans de moure, repassa totes les captures que té el rival.', posicio: 'Si dubtes, compara dues jugades: què ataca cadascuna i què deixa sense defensar.' }[m.kind as string] ?? '';
  const theme = (['defensa', 'rei', 'desenvolupament', 'passiva'] as Theme[]).find(t => T.has(t)) ?? (m.phase === 'final' ? 'final' : p.captured && r?.to === p.to && r.captured ? 'canvi' : null);
  return { lead, bad: B, good: W, tip, theme };
}

export function themeOf(m: Mistake): Theme | null {
  if (m.kind !== 'posicio') return null; try { return detail(m).theme; } catch { return null; /* dades antigues */ }
}

/* ---------- Amenaces: què passaria si un bàndol jugués dos cops seguits ---------- */
export function pass(fen: string): string | null {
  const c = new Chess(fen); if (c.isCheck() || c.isGameOver()) return null;
  const f = fen.split(' '); f[1] = f[1] === 'w' ? 'b' : 'w'; f[3] = '-';
  try { return new Chess(f.join(' ')).moves().length ? f.join(' ') : null; } catch { return null; }
}
export function threatText(fen: string, l: Line): { san: string; what: string } | null {
  const sign = fen.split(' ')[1] === 'w' ? 1 : -1, f = follow(fen, l.pv), first = f.moves[0]; if (!first) return null;
  if (l.mate !== undefined) return l.mate * sign > 0 ? { san: catalan(first.san), what: `, mat en ${Math.abs(l.mate)}` } : null;
  const gain = (f.mat - material(fen)) * sign;
  return gain >= 2 ? { san: catalan(first.san), what: `, per guanyar ${pts(gain)} de material` } : null;
}
export async function threats(m: Mistake, evaluate: Evaluate): Promise<{ bad?: string; good?: string }> {
  const { bad, good } = lines(m), o: { bad?: string; good?: string } = {}, before = pass(m.fen), after = good[0] && pass(good[0].after);
  if (before) {
    const t = threatText(before, (await evaluate(before, 60_000, 1))[0]);
    if (t) o.bad = `Abans de moure, el rival amenaçava ${t.san}${t.what}${bad[1] && catalan(bad[1].san) === t.san ? `, i ${catalan(bad[0].san)} no ho evita` : ''}.`;
  }
  if (after) { const t = threatText(after, (await evaluate(after, 60_000, 1))[0]); if (t) o.good = `${catalan(good[0].san)} crea una amenaça: ${t.san}${t.what}.`; }
  return o;
}
