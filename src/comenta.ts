import { Chess, type Move } from 'chess.js';
import { catalan, follow, material, winPct, type Evaluate } from './core.ts';
import { achieves, also, and, at as where, level, loose, pass, pieces, pts, threatText, top, VAL } from './explica.ts';
import type { Good, Line } from './types.ts';

/** Comentari de qualsevol jugada, pròpia o del rival. Només diu coses comprovades al tauler o pel motor. */
export interface Comment { lead: string; facts: string[]; nextTitle: string; next: string[]; played: Move[]; better: Move[] }
const p100 = (n: number) => `${Math.round(n)}\u00a0%`;
const facts = (m: Move) => also(top(achieves(m)));

/** Per què és bona una resposta: què fa, què amenaça, com continua o què guanya. Si no es troba res, es diu. */
async function why(l: Move[], ev: Evaluate): Promise<string> {
  const r = l[0], R = catalan(r.san), f = facts(r); if (f) return `${R} ${f}.`;
  const p = pass(r.after), t = p && threatText(p, (await ev(p, 60_000, 1))[0]); if (t) return `${R} amenaça ${t.san}${t.what}.`;
  const n = l[2], g = n && facts(n); if (g) return `${R}, amb la idea de jugar ${catalan(n.san)} després de ${catalan(l[1].san)}: ${g}.`;
  let v = material(r.before); l.forEach((x, i) => { const y = l[i + 1]; if (y ? !y.captured : !x.captured) v = material(x.after); });
  const gain = (v - material(r.before)) * (r.color === 'w' ? 1 : -1); if (gain >= 1) return `${R} acaba guanyant ${pts(gain)} de material si se segueix la variant.`;
  return `${R}. No hi trobo cap motiu tàctic: la diferència és de posició. Mira la variant al tauler.`;
}

export async function comment(m: Move, prev: Move | undefined, answer: Move | undefined, mine: boolean, ev: Evaluate): Promise<Comment> {
  const white = m.color === 'w', view = (l: Line) => (white ? winPct(l) : 100 - winPct(l)), P = catalan(m.san), after = new Chess(m.after), over = after.isGameOver();
  const ls = await ev(m.before, 200_000, 2), nx: Line | null = over ? null : (await ev(m.after, 150_000, 1))[0], at = ls.findIndex(l => l.pv[0] === m.lan);
  const best = view(ls[0]), got = after.isCheckmate() ? 100 : over ? 50 : at >= 0 ? view(ls[at]) : Math.min(best, view(nx!)), loss = best - got, second = ls[1] ? view(ls[1]) : null;
  const better = follow(m.before, ls[0].pv, 6).moves, B = catalan(better[0]?.san ?? ''), only = new Chess(m.before).moves().length === 1;
  const out: Comment = { lead: '', facts: [], nextTitle: '', next: [], played: [m, ...(nx ? follow(m.after, nx.pv, 6).moves : [])], better: at === 0 || loss < 2 ? [] : better };

  // Com de bona és
  if (after.isCheckmate()) out.lead = 'Fa mat i acaba la partida.';
  else if (only) out.lead = 'Era l’única jugada legal.';
  else if (at === 0) out.lead = second !== null && best - second >= 10 ? `Era l’única bona: amb la segona opció, ${catalan(follow(m.before, ls[1].pv, 1).moves[0].san)}, ${mine ? 'la teva probabilitat de guanyar' : 'la probabilitat de guanyar del rival'} hauria baixat del ${p100(best)} al ${p100(second)}.` : 'És la millor jugada segons el motor, tot i que n’hi havia d’altres de semblants.';
  else if (loss < 2) out.lead = `És pràcticament tan bona com ${B}, la preferida del motor.`;
  else if (loss < 5) out.lead = `És una jugada correcta, però ${B} era una mica millor.`;
  else out.lead = `Hi havia una jugada millor: ${B}. ${mine ? 'La teva posició' : 'La posició del rival'} ${level(best) === level(got) ? 'empitjora' : `era ${level(best)} i passa a ser ${level(got)}`} (del ${p100(best)} al ${p100(got)}).`;

  // Què fa
  const did = facts(m); if (did && !after.isCheckmate()) out.facts.push(`${P} ${did}.`);
  if (loss >= 5 && !over) { const a = new Chess(m.before), left = pieces(after).filter(x => x.color === m.color && loose(after, x) && (x.square === m.to || !loose(a, x))); if (left.length) out.facts.push(`Deixa ${and(left.map(where))} sense prou defensa.`); }
  if (prev?.captured && m.captured && prev.to === m.to) out.facts.push('És una recaptura: recupera material que s’acabava de perdre.');
  const reply = out.played[1], had = pass(m.before), has = over ? null : pass(m.after);
  if (had) { const t = threatText(had, (await ev(had, 60_000, 1))[0]); if (t) { const stopped = loss < 5 && (!reply || catalan(reply.san) !== t.san); out.facts.push(`Abans, ${mine ? 'el rival amenaçava' : 'tu amenaçaves'} ${t.san}${t.what}${stopped ? ', i aquesta jugada ho té en compte' : reply && catalan(reply.san) === t.san ? ', i aquesta jugada no ho evita' : ''}.`); } }
  if (has) { const t = threatText(has, (await ev(has, 60_000, 1))[0]); if (t) out.facts.push(`Ara ${mine ? 'amenaces' : 'el rival amenaça'} ${t.san}${t.what}.`); }
  if (loss >= 5 && better[0]) { const f = facts(better[0]); if (f) out.facts.push(`En canvi, ${B} ${f}.`); }

  if (!out.facts.length && !after.isCheckmate()) out.facts.push(`${P} és una jugada tranquil·la: no captura res ni crea cap amenaça directa.`);

  // Què venia després
  if (reply) {
    const because = await why(out.played.slice(1), ev), same = answer?.lan === reply.lan;
    if (!mine) {
      out.nextTitle = loss >= 10 ? 'Com aprofitar-ho' : 'La teva millor resposta'; out.next.push(because);
      if (answer) out.next.push(same ? 'És el que vas jugar.' : `Tu vas jugar ${catalan(answer.san)}.`);
    } else { out.nextTitle = 'La millor resposta del rival'; out.next.push(because); if (answer) out.next.push(same ? 'És el que va jugar.' : `El rival va jugar ${catalan(answer.san)}.`); }
  }
  return out;
}

/** Per què no serveix un intent d'exercici: la resposta del rival, si fa alguna cosa que es pugui explicar. */
export async function refute(fen: string, uci: string, ev: Evaluate): Promise<string> {
  const m = new Chess(fen).move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }); if (new Chess(m.after).isGameOver()) return '';
  const l = (await ev(m.after, 100_000, 1))[0], r = follow(m.after, l.pv, 1).moves[0]; if (!r) return '';
  if (l.mate !== undefined && l.mate > 0 === (r.color === 'w')) return Math.abs(l.mate) === 1 ? `El rival fa mat amb ${catalan(r.san)}.` : `El rival té mat en ${Math.abs(l.mate)} començant per ${catalan(r.san)}.`;
  const f = facts(r); return f ? `El rival respondria ${catalan(r.san)}: ${f}.` : '';
}
/** Primera pista, sense dir quina peça és. */
export function clue(fen: string, uci: string): string {
  const m = new Chess(fen).move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
  return m.san.includes('#') ? 'Hi ha mat en una jugada.' : m.promotion ? 'Un peó pot coronar.' : m.san.includes('+') ? 'Comença mirant tots els teus escacs.' : m.captured ? 'Comença mirant totes les teves captures.' : 'No és cap escac ni cap captura. Mira què amenaça el rival i quina peça pots millorar o fer servir per atacar.';
}

/** Errors del rival, amb les avaluacions ja desades. used: si la resposta va conservar el regal. */
export function rivalErrors(win: number[], white: boolean, max = 6): { ply: number; loss: number; used: boolean | null }[] {
  const me = win.map(w => (white ? w : 100 - w)), out: { ply: number; loss: number; used: boolean | null }[] = [];
  for (let i = white ? 1 : 0; i + 1 < me.length; i += 2) { const d = me[i + 1] - me[i]; if (d >= 10) out.push({ ply: i, loss: d, used: i + 2 < me.length ? me[i + 1] - me[i + 2] < 5 : null }); }
  return out.sort((a, b) => b.loss - a.loss).slice(0, max).sort((a, b) => a.ply - b.ply);
}
/** Recaptures, captures gratis, treure una peça atacada i jugades forçades no tenen mèrit especial. */
export function obvious(m: Move, prev?: Move): boolean {
  const c = new Chess(m.before); if (c.moves().length < 3) return true;
  if (!m.captured) return c.attackers(m.from, m.color === 'w' ? 'b' : 'w').some(s => VAL[c.get(s)!.type] < VAL[m.piece]); if (prev?.captured && prev.to === m.to) return true;
  return (VAL[m.captured] > VAL[m.piece] || !c.attackers(m.to, m.color === 'w' ? 'b' : 'w').length);
}
/** Jugades pròpies que eren l'única bona i no eren òbvies. Torna null si es cancel·la. */
export async function goodMoves(h: Move[], win: number[], white: boolean, ev: Evaluate, alive: () => boolean = () => true, max = 3): Promise<Good[] | null> {
  const me = win.map(w => (white ? w : 100 - w)), view = (l: Line) => (white ? winPct(l) : 100 - winPct(l)), out: Good[] = [];
  const gap = (ls: Line[], m: Move) => (ls[1] && ls[0].pv[0] === m.lan ? view(ls[0]) - view(ls[1]) : 0);
  for (let i = white ? 0 : 1; i < h.length; i += 2) {
    if (i < 8 || me[i] - me[i + 1] > 3 || me[i + 1] < 20 || obvious(h[i], h[i - 1])) continue;
    if (!alive()) return null;
    if (gap(await ev(h[i].before, 40_000, 2), h[i]) < 12) continue;
    const g = gap(await ev(h[i].before, 200_000, 2), h[i]); if (g >= 12) out.push({ ply: i, gap: Math.round(g) });
  }
  return out.sort((a, b) => b.gap - a.gap).slice(0, max).sort((a, b) => a.ply - b.ply);
}
