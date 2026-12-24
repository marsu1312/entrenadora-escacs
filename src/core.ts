import { Chess, type Move } from 'chess.js';
import { nom } from './noms.ts';
import type { Attempt, Analysis, Card, Game, Kind, Line, Mistake, Phase, Severity } from './types.ts';

/* ---------- Probabilitat de victòria i gravetat ---------- */
/** Percentatge de victòria de les blanques (corba logística de Lichess). */
export function winPct(l: Line): number {
  if (l.mate !== undefined) return l.mate > 0 ? 100 : 0;
  const cp = Math.max(-1000, Math.min(1000, l.cp ?? 0));
  return 100 / (1 + Math.exp(-0.00368208 * cp));
}
export function classify(loss: number): Severity | null {
  return loss >= 15 ? 'greu' : loss >= 10 ? 'error' : loss >= 5 ? 'imprecisio' : null;
}

/* ---------- Tauler ---------- */
const VAL: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const NAME: Record<string, string> = { p: 'el peó', n: 'el cavall', b: "l'alfil", r: 'la torre', q: 'la dama', k: 'el rei' };
export function material(fen: string): number {
  let s = 0;
  for (const c of fen.split(' ')[0]) { const v = VAL[c.toLowerCase()]; if (v) s += c === c.toLowerCase() ? -v : v; }
  return s;
}
export function phaseOf(fen: string, ply: number): Phase {
  const n = (fen.split(' ')[0].match(/[nbrq]/gi) ?? []).length;
  return n <= 6 ? 'final' : ply < 20 ? 'obertura' : 'mig joc';
}
/** Notació catalana: R rei, D dama, T torre, A alfil, C cavall. */
export const catalan = (san: string) =>
  san.replace(/[KQRBN]/g, c => ({ K: 'R', Q: 'D', R: 'T', B: 'A', N: 'C' })[c]!);

export function playUci(c: Chess, uci: string): Move | null {
  try { return c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }); } catch { return null; }
}
/** Segueix una variant i n'extreu les jugades i el material quan s'acaben les captures. */
export function follow(fen: string, pv: string[], max = 9) {
  const c = new Chess(fen); const moves: Move[] = []; let mat = material(fen);
  for (const u of pv.slice(0, max)) { const m = playUci(c, u); if (!m) break; moves.push(m); }
  for (let i = 0; i < moves.length; i++) {
    const next = moves[i + 1];
    if (next ? !next.captured : !moves[i].captured) mat = material(moves[i].after);
  }
  return { moves, mat };
}

/* ---------- PGN ---------- */
export const tag = (pgn: string, k: string) => pgn.match(new RegExp(`\\[${k} "([^"]*)"\\]`))?.[1] ?? '';
const secs = (s: string) => s.split(':').reduce((a, x) => a * 60 + Number(x), 0);
export const clocks = (pgn: string) => [...pgn.matchAll(/\[%clk ([\d:.]+)\]/g)].map(m => secs(m[1]));
export function control(tc: string) {
  if (!tc || tc.includes('/') || tc === '-') return null;
  const [base, inc] = tc.split('+').map(Number);
  return base ? { base, inc: inc || 0 } : null;
}
export function timeClass(tc: string) {
  const c = control(tc); if (!c) return 'daily';
  const t = c.base + 40 * c.inc; return t < 180 ? 'bullet' : t < 600 ? 'blitz' : 'rapid';
}
export function openingName(ecoUrl: string): string {
  const slug = decodeURIComponent(ecoUrl.split('/openings/')[1] ?? '');
  const name = slug.replace(/-?\d+\.+.*$/, '').replace(/-/g, ' ').trim();
  const m = name.match(/^.*?\b(Defense|Opening|Game|Attack|Gambit|System)\b/);
  return m?.[0] ?? name;
}
const DRAWS = ['agreed', 'repetition', 'stalemate', 'insufficient', '50move', 'timevsinsufficient'];
export function fromApi(g: any, user: string): Game | null {
  if (g.rules !== 'chess' || !g.pgn || tag(g.pgn, 'SetUp') === '1') return null;
  const u = user.toLowerCase();
  const color = g.white.username.toLowerCase() === u ? 'white' : g.black.username.toLowerCase() === u ? 'black' : null;
  if (!color) return null;
  const me = g[color], op = g[color === 'white' ? 'black' : 'white'];
  return {
    id: g.uuid || g.url, url: g.url, endTime: g.end_time, timeClass: g.time_class, timeControl: g.time_control, color,
    rating: me.rating, opp: op.username, oppRating: op.rating, pgn: g.pgn,
    result: me.result === 'win' ? 'win' : DRAWS.includes(me.result) ? 'draw' : 'loss',
    reason: me.result === 'win' ? op.result : me.result, opening: openingName(g.eco || tag(g.pgn, 'ECOUrl')),
  };
}
export function fromPgn(text: string, user: string): Game[] {
  const out: Game[] = [], u = user.toLowerCase();
  for (const raw of text.replace(/\r/g, '').split(/\n(?=\[Event )/)) {
    const pgn = raw.trim(), t = (k: string) => tag(pgn, k), res = t('Result');
    const color = t('White').toLowerCase() === u ? 'white' : t('Black').toLowerCase() === u ? 'black' : null;
    if (!color || !['1-0', '0-1', '1/2-1/2'].includes(res) || t('SetUp') === '1' || /960|bughouse|crazyhouse/i.test(t('Variant'))) continue;
    try { new Chess().loadPgn(pgn); } catch { continue; }
    const me = color === 'white' ? 'White' : 'Black', op = me === 'White' ? 'Black' : 'White';
    const d = (t('EndDate') || t('UTCDate') || t('Date')).replace(/\./g, '-'), h = (t('EndTime') || t('UTCTime') || '12:00:00').slice(0, 8);
    const end = Date.parse(`${d}T${h}Z`) / 1000;
    if (!Number.isFinite(end)) continue;
    const link = t('Link'), term = t('Termination').toLowerCase();
    out.push({
      id: link || `${t('White')}-${t('Black')}-${end}`, url: /^https:\/\/www\.chess\.com\//.test(link) ? link : '', endTime: end,
      timeControl: t('TimeControl'), timeClass: timeClass(t('TimeControl')), color, rating: +t(me + 'Elo') || 0, opp: t(op), oppRating: +t(op + 'Elo') || 0,
      result: res === '1/2-1/2' ? 'draw' : (res === '1-0') === (color === 'white') ? 'win' : 'loss',
      reason: /on time/.test(term) ? 'timeout' : /checkmate/.test(term) ? 'checkmated' : /resign/.test(term) ? 'resigned' : '',
      opening: openingName(t('ECOUrl')) || t('Opening'), pgn,
    });
  }
  return out;
}

/* ---------- Anàlisi ---------- */
export type Evaluate = (fen: string, nodes: number, multipv: number) => Promise<Line[]>;
export const NODES = 60_000, DEEP = 300_000;
const pct = (n: number) => `${Math.round(n)} %`;
const pts = (n: number) => (n === 1 ? '1 punt' : `${n} punts`);
const seq = (m: Move[], n: number) => m.slice(0, n).map(x => catalan(x.san)).join(' ') + (m.length > n ? '…' : '');

/** Tipus d'error i explicació, només a partir de les variants del motor i del recompte de material. */
export function explain(prev: Move | undefined, move: Move, best: Line, after: Line, wBefore: number, wAfter: number): { kind: Kind; text: string } {
  const sign = move.color === 'w' ? 1 : -1;
  const good = follow(move.before, best.pv), bad = follow(move.after, after.pv);
  const now = material(move.before) * sign, gain = good.mat * sign - now, lost = now - bad.mat * sign;
  const b = catalan(good.moves[0]?.san ?? ''), p = catalan(move.san), r = bad.moves[0];
  const mateFor = best.mate !== undefined && best.mate * sign > 0, mateAgainst = after.mate !== undefined && after.mate * sign < 0;
  if (mateFor && !(after.mate !== undefined && after.mate * sign > 0))
    return { kind: 'mat-no-vist', text: `Tenies mat en ${Math.abs(best.mate!)} començant per ${b}.` };
  if (mateAgainst && !(best.mate !== undefined && best.mate * sign < 0))
    return { kind: 'mat-permes', text: `Després de ${p}, el rival té mat en ${Math.abs(after.mate!)}${r ? ` començant per ${catalan(r.san)}` : ''}. Calia ${b}.` };
  if (lost >= 2 && r && gain - -lost >= 2) {
    if (r.captured && VAL[r.captured] >= 2)
      return { kind: 'penjada', text: `${p} deixa ${NAME[r.captured]} de ${r.to} mal defensat: ${catalan(r.san)} el captura i el canvi et costa ${pts(lost)} de material. Era millor ${b}.`.replace(/(la (?:torre|dama) de \w\d) mal defensat: (\S+) el captura/, '$1 mal defensada: $2 la captura') };
    return { kind: 'tactica-permesa', text: `${p} permet ${seq(bad.moves, 5)}, i acabes perdent ${pts(lost)} de material. Era millor ${b}.` };
  }
  if (gain >= 2 && gain + lost >= 2) {
    const m = good.moves[0];
    if (prev?.captured && m?.captured && m.to === prev.to) return { kind: 'tactica-no-vista', text: `Calia recapturar amb ${b}. Amb ${p} deixes escapar ${pts(gain + lost)} de material.` };
    return { kind: 'tactica-no-vista', text: `Podies guanyar ${pts(gain)} de material amb ${seq(good.moves, 5)}.` };
  }
  return { kind: 'posicio', text: `El motor prefereix ${b}. Amb ${p}, la teva probabilitat de guanyar baixa del ${pct(wBefore)} al ${pct(wAfter)}, sense una pèrdua clara de material a la variant principal.` };
}

export async function analyse(g: Game, evaluate: Evaluate, progress: (f: number) => void = () => {}): Promise<Analysis> {
  const c = new Chess(); c.loadPgn(g.pgn);
  const hist = c.history({ verbose: true }), clk = clocks(g.pgn), tc = control(g.timeControl), hasClk = !!tc && clk.length === hist.length;
  const fens = hist.map(m => m.before); if (hist.length) fens.push(hist.at(-1)!.after);
  const ev: Line[] = [];
  for (let i = 0; i < fens.length; i++) {
    const p = new Chess(fens[i]);
    ev.push(p.isCheckmate() ? { mate: p.turn() === 'w' ? -1 : 1, pv: [] } : p.isDraw() ? { cp: 0, pv: [] } : (await evaluate(fens[i], NODES, 1))[0]);
    progress((i + 1) / fens.length);
  }
  const win = ev.map(winPct), mine = g.color === 'white' ? 'w' : 'b';
  const view = (w: number) => (mine === 'w' ? w : 100 - w);
  const a: Analysis = { id: g.id, win: win.map(x => Math.round(x * 10) / 10), mistakes: [], moves: { obertura: 0, 'mig joc': 0, final: 0 }, loss: { obertura: 0, 'mig joc': 0, final: 0 } };
  for (let i = 0; i < hist.length; i++) {
    const m = hist[i]; if (m.color !== mine) continue;
    const phase = phaseOf(m.before, i); a.moves[phase]++;
    let best = ev[i], before = view(win[i]), after = view(win[i + 1]), solutions: string[] | undefined;
    if (best.pv[0] === m.lan) continue;
    let sev = classify(before - after);
    if (sev && sev !== 'imprecisio') {
      // Es confirma amb més profunditat abans de donar-ho per bo.
      const lines = await evaluate(m.before, DEEP, 3);
      const next = ev[i + 1].pv.length ? (await evaluate(m.after, DEEP, 1))[0] : ev[i + 1];
      const w = lines.map(l => view(winPct(l)));
      const at = lines.findIndex(l => l.pv[0] === m.lan);
      best = lines[0]; before = w[0]; after = at >= 0 ? w[at] : view(winPct(next)); ev[i + 1] = next;
      sev = classify(before - after);
      const ok = lines.filter((l, k) => w[0] - w[k] < 5 && !(best.mate !== undefined && l.mate === undefined));
      // Si les tres primeres jugades són bones, la posició no és un exercici clar.
      if (sev && sev !== 'imprecisio' && (ok.length < 3) && at !== 0) solutions = ok.map(l => l.pv[0]).filter(u => u !== m.lan);
    }
    const loss = Math.max(0, before - after); a.loss[phase] += loss;
    if (!sev) continue;
    const spent = hasClk && i >= 2 ? Math.max(0, clk[i - 2] - clk[i] + tc!.inc) : undefined;
    const beforeOpp = i > 0 ? view(win[i - 1]) : before;
    a.mistakes.push({
      ply: i, fen: m.before, prev: hist[i - 1]?.lan, played: m.lan, best: best.pv[0], line: follow(m.before, best.pv, 6).moves.map(x => x.san), reply: follow(m.after, ev[i + 1].pv, 6).moves.map(x => x.san),
      loss: Math.round(loss), before: Math.round(before), after: Math.round(after), sev, phase, clock: hasClk ? clk[i] : undefined, spent,
      missedChance: before - beforeOpp >= 10, solutions, ...explain(hist[i - 1], m, best, ev[i + 1], before, after),
    });
  }
  return a;
}

/* ---------- Exercicis i repetició espaiada ---------- */
export const dayStr = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export function addDays(s: string, n: number) { const [y, m, d] = s.split('-').map(Number); return dayStr(new Date(y, m - 1, d + n)); }
export const STEPS = [1, 3, 7, 16, 35, 90];
export function review(card: Card, ok: boolean, today: string): Card {
  return ok
    ? { ...card, seen: card.seen + 1, due: addDays(today, STEPS[Math.min(card.box, STEPS.length - 1)]), box: Math.min(card.box + 1, STEPS.length) }
    : { ...card, seen: card.seen + 1, due: today, box: 0 };
}
export function makeCards(g: Game, a: Analysis, today: string, max = 4): Card[] {
  return a.mistakes.filter(m => m.solutions?.length).sort((x, y) => y.loss - x.loss).slice(0, max).map(m => ({
    id: `${g.id}:${m.ply}`, gameId: g.id, ply: m.ply, fen: m.fen, prev: m.prev, color: g.color, kind: m.kind, phase: m.phase, played: m.played,
    solutions: m.solutions!, line: m.line, text: m.text, box: 0, due: today, seen: 0,
  }));
}
/** Primer els repassos pendents; després exercicis nous, prioritzant el punt feble. */
export function session(cards: Card[], today: string, n: number, focus?: (c: Card) => boolean): Card[] {
  const due = cards.filter(c => c.due <= today), f = (c: Card) => (focus?.(c) ? 0 : 1);
  return [...due.filter(c => c.seen).sort((a, b) => a.due.localeCompare(b.due) || a.box - b.box), ...due.filter(c => !c.seen).sort((a, b) => f(a) - f(b))].slice(0, n);
}
export function streak(days: string[], today: string): number {
  const s = new Set(days); let d = s.has(today) ? today : addDays(today, -1), n = 0;
  while (s.has(d)) { n++; d = addDays(d, -1); }
  return n;
}

/** Un sol resultat per exercici i dia, el primer: les repeticions no han de moure el percentatge. */
export function firstTries(at: Attempt[]): Attempt[] { const s = new Set<string>(); return at.filter(a => { const k = `${a.date}|${a.card}`; if (s.has(k)) return false; s.add(k); return true; }); }

/* ---------- Diagnòstic ---------- */
/** Errors de posició que es poden concretar. name: com es diu al resum setmanal. */
export const THEMES: Record<string, { name: string; title: string; what: string; advice: string; habit: string }> = {
  defensa: { name: 'peces que queden amb poca defensa', title: 'Deixes peces amb poca defensa', what: 'vegades has deixat una peça en perill sense perdre-la de seguida', advice: 'Quan moguis una peça, pregunta’t què estava defensant i si on va la poden atacar.', habit: 'Juga una partida i, abans de moure, mira què deixa de defensar la peça que mous.' },
  rei: { name: 'jugades que exposen el teu rei', title: 'Debilites el teu rei', what: 'vegades has perdut l’enroc o has mogut peons de davant del rei', advice: 'Enroca aviat i no moguis els peons de davant del rei si no hi ha un motiu concret.', habit: 'Juga una partida: enroca abans de la jugada 10 i no toquis després els peons de davant del rei.' },
  desenvolupament: { name: 'peces que tardes a treure', title: 'Tardes a treure les peces', what: 'vegades has mogut una altra peça quan encara en tenies per desenvolupar', advice: 'A l’obertura, treu una peça nova a cada jugada i no moguis dos cops la mateixa sense motiu.', habit: 'Juga una partida i treu els dos cavalls i els dos alfils abans de començar cap atac.' },
  passiva: { name: 'peces que queden poc actives', title: 'Poses peces on fan poca feina', what: 'vegades has portat una peça a una casella on gairebé no es podia moure', advice: 'Entre dues jugades semblants, tria la que dona més caselles a les teves peces.', habit: 'Juga una partida i, quan no hi hagi amenaces, millora la peça que menys fa.' },
  canvi: { name: 'canvis de peces que no et convenien', title: 'Fas canvis que no et convenen', what: 'vegades has canviat peces i la posició ha empitjorat', advice: 'Abans de canviar, compara la peça que dones amb la que et treus de sobre, i mira com queda la posició després.', habit: 'Juga una partida i, abans de cada canvi, digues-te què hi guanyes.' },
  final: { name: 'jugades imprecises als finals', title: 'Als finals perds avantatge a poc a poc', what: 'vegades has empitjorat un final sense perdre material de seguida', advice: 'Als finals, activa el rei, posa les torres darrere dels peons passats i compta abans d’avançar.', habit: 'Juga una partida i, si arribes al final, activa el rei de seguida.' },
};
export interface Weakness { id: string; title: string; stat: string; advice: string; habit: string; cost: number; refs: { game: string; ply?: number }[]; match: (c: Card) => boolean; /** Prou repetit per no ser casualitat. */ clar: boolean }
const KINDS: { kinds: Kind[]; id: string; title: string; what: string; advice: string; habit: string }[] = [
  { id: 'penjades', kinds: ['penjada'], title: 'Deixes peces mal defensades', what: 'vegades has perdut material perquè una peça quedava mal defensada', advice: 'Abans de moure, repassa què ataca el rival i què deixa de protegir la peça que mous.', habit: 'Juga una partida i, abans de cada jugada, mira totes les captures que té el rival.' },
  { id: 'tactica-permesa', kinds: ['tactica-permesa'], title: 'Permets combinacions del rival', what: 'vegades has permès una seqüència que et costava material', advice: 'Quan tinguis una jugada triada, busca la resposta més molesta: escacs, captures i amenaces.', habit: 'Juga una partida i, abans de cada jugada, busca els escacs i les amenaces del rival.' },
  { id: 'tactica-no-vista', kinds: ['tactica-no-vista'], title: 'Se t’escapa material que podies guanyar', what: 'vegades podies guanyar material i no ho vas veure', advice: 'Després de cada jugada rival, pregunta’t què ha deixat sense defensa.', habit: 'Juga una partida i, a cada torn, mira primer els teus escacs i captures.' },
  { id: 'mats', kinds: ['mat-permes', 'mat-no-vist'], title: 'Els mats decideixen massa partides', what: 'vegades has permès un mat forçat o has deixat escapar el teu', advice: 'Amb els reis exposats, calcula sempre tots els escacs, els teus i els del rival.', habit: 'Juga una partida i vigila a cada torn quines caselles d’escapada té el teu rei.' },
];
export const MIN_GAMES = 5, FINESTRA = 20;
const RITME: Record<string, string> = { bullet: 'bullet', blitz: 'blitz', rapid: 'ràpides', daily: 'diàries' };
/** Les partides que compten ara: les 20 últimes analitzades del ritme que més es juga. Si d'aquell ritme n'hi ha poques, de tots. */
export function mostra(games: Game[], an: Map<string, Analysis>, max = FINESTRA): { games: Game[]; ritme: string } {
  const l = games.filter(g => an.has(g.id)).sort((a, b) => b.endTime - a.endTime), k = new Map<string, number>(); for (const g of l.slice(0, 30)) k.set(g.timeClass, (k.get(g.timeClass) ?? 0) + 1);
  const [c, n] = [...k].sort((a, b) => b[1] - a[1])[0] ?? ['', 0]; if (k.size > 1 && n < 10) return { games: l.slice(0, max), ritme: '' };
  return { games: l.filter(g => g.timeClass === c).slice(0, max), ritme: RITME[c] ?? '' };
}
/** Jugades pròpies amb el temps que s'hi va dedicar, sense les deu primeres ni les recaptures, que tothom fa de pressa. */
const ritmes = new WeakMap<Game, { ply: number; spent: number; clock: number }[]>();
export function temps(g: Game) {
  const ja = ritmes.get(g); if (ja) return ja; const out: { ply: number; spent: number; clock: number }[] = []; ritmes.set(g, out);
  const clk = clocks(g.pgn), tc = control(g.timeControl); if (!tc) return out;
  const san = g.pgn.replace(/^\[.*\]\s*$/gm, '').replace(/\{[^}]*\}/g, ' ').replace(/\d+\.+/g, ' ').split(/\s+/).filter(x => /^(O-O|[KQRBNa-h])/.test(x)); if (san.length !== clk.length) return out;
  const on = (x: string) => (x.includes('x') ? x.match(/[a-h][1-8](?=(=|\+|#|$|[!?]))/)?.[0] : undefined);
  for (let i = g.color === 'white' ? 0 : 1; i < san.length; i += 2) if (i >= 16 && !(on(san[i]) && on(san[i]) === on(san[i - 1]))) out.push({ ply: i, spent: Math.max(0, clk[i - 2] - clk[i] + tc.inc), clock: clk[i] });
  return out;
}
/** Quantes desviacions típiques separen dues proporcions. */
export function separa(e1: number, n1: number, e2: number, n2: number) { if (!n1 || !n2) return 0; const p = (e1 + e2) / (n1 + n2), d = Math.sqrt(p * (1 - p) * (1 / n1 + 1 / n2)); return d ? (e1 / n1 - e2 / n2) / d : 0; }
const cada = (e: number, n: number) => (e ? `1 de cada ${Math.max(1, Math.round(n / e))}` : 'cap');
export function diagnose(games: Game[], an: Map<string, Analysis>, theme: (m: Mistake) => string | null = () => null): Weakness[] {
  const { games: done, ritme } = mostra(games, an), n = done.length, out: Weakness[] = [], en = `en les últimes ${n} partides${ritme && ritme !== 'bullet' && ritme !== 'blitz' ? ` ${ritme}` : ritme ? ` de ${ritme}` : ''}`;
  if (n < MIN_GAMES) return [];
  const all = done.flatMap(g => an.get(g.id)!.mistakes.filter(m => m.sev !== 'imprecisio').map(m => ({ g, m })));
  type E = (typeof all)[number];
  const sum = (x: E[]) => x.reduce((s, e) => s + e.m.loss, 0) / n;
  // Un error que surt a moltes partides pesa més que el mateix nombre d'errors en una de sola.
  const llocs = (x: E[]) => new Set(x.map(e => e.g.id)).size, pes = (x: E[]) => (sum(x) * llocs(x)) / (llocs(x) + 2), basta = (x: E[]) => x.length >= 3 && llocs(x) >= 3, clar = (x: E[]) => x.length >= 6 && llocs(x) >= Math.max(5, n * 0.25);
  const refs = (x: E[]) => [...x].sort((a, b) => b.m.loss - a.m.loss).slice(0, 3).map(e => ({ game: e.g.id, ply: e.m.ply }));
  for (const k of KINDS) {
    const x = all.filter(e => k.kinds.includes(e.m.kind));
    if (basta(x)) out.push({ id: k.id, title: k.title, stat: `${x.length} ${k.what} ${en}.`, advice: k.advice, habit: k.habit, cost: pes(x), clar: clar(x), refs: refs(x), match: c => k.kinds.includes(c.kind) });
  }
  for (const [k, t] of Object.entries(THEMES)) {
    const x = all.filter(e => e.m.kind === 'posicio' && theme(e.m) === k), ids = new Set(x.map(e => `${e.g.id}:${e.m.ply}`));
    if (basta(x)) out.push({ id: `posicio-${k}`, title: t.title, stat: `${x.length} ${t.what} ${en}.`, advice: t.advice, habit: t.habit, cost: pes(x), clar: clar(x), refs: refs(x), match: c => ids.has(c.id) });
  }
  const tot = { m: 0, l: 0 }, ph: Record<string, { m: number; l: number }> = {};
  for (const g of done) for (const p of ['obertura', 'mig joc', 'final'] as Phase[]) {
    const a = an.get(g.id)!; ph[p] ??= { m: 0, l: 0 }; ph[p].m += a.moves[p]; ph[p].l += a.loss[p]; tot.m += a.moves[p]; tot.l += a.loss[p];
  }
  const PH: Record<Phase, [string, string, string]> = {
    obertura: ['Comences perdent terreny a l’obertura', 'Desenvolupa les peces, enroca aviat i no moguis dues vegades la mateixa peça sense motiu.', 'Juga una partida i intenta haver enrocat abans de la jugada 10.'],
    'mig joc': ['El mig joc és on més cedeixes', 'Quan no hi hagi tàctica, millora la teva pitjor peça.', 'Juga una partida i, quan dubtis, mou la peça que menys fa.'],
    final: ['Els finals et costen punts', 'Activa el rei de seguida que marxen les dames i crea un peó passat.', 'Juga una partida i, si arribes al final, activa el rei de seguida.'],
  };
  for (const p of Object.keys(PH) as Phase[]) {
    const r = ph[p].l / (ph[p].m || 1), avg = tot.l / (tot.m || 1), x = all.filter(e => e.m.phase === p);
    if (ph[p].m >= 40 && x.length >= 3 && r > avg * 1.25) out.push({ id: `fase-${p}`, title: PH[p][0], stat: `Hi perds ${r.toFixed(1).replace('.', ',')} punts de probabilitat de victòria per jugada; la teva mitjana és ${avg.toFixed(1).replace('.', ',')}.`, advice: PH[p][1], habit: PH[p][2], cost: ((r - avg) * ph[p].m) / n, clar: ph[p].m >= 100 && llocs(x) >= 5, refs: refs(x), match: c => c.phase === p });
  }
  // Temps: comptar errors ràpids no diu res si gairebé tot es juga ràpid. Es compara cada quantes jugades es falla de cada manera.
  const per = new Map(all.map(e => [`${e.g.id}:${e.m.ply}`, e])), tot2 = done.flatMap(g => temps(g).map(t => ({ g, t, e: per.get(`${g.id}:${t.ply}`), tc: control(g.timeControl)!.base }))), just = tot2.filter(x => x.t.clock < x.tc * 0.1), folgat = tot2.filter(x => x.t.clock >= x.tc * 0.1), rapid = folgat.filter(x => x.t.spent <= Math.max(2, x.tc * 0.01)), pensat = folgat.filter(x => x.t.spent > Math.max(2, x.tc * 0.01));
  const compara = (a: typeof tot2, b: typeof tot2) => { const x = a.flatMap(z => z.e ?? []), y = b.filter(z => z.e).length, z = separa(x.length, a.length, y, b.length), extra = Math.max(0, x.length - (a.length * y) / (b.length || 1)); return { x, z, hi: x.length >= 4 && b.length >= 20 && z >= 1, cost: x.length ? (sum(x) * extra) / x.length : 0, a: cada(x.length, a.length), b: cada(y, b.length) }; };
  const late = done.filter(g => g.result === 'loss' && g.reason === 'timeout'), low = compara(just, folgat), fast = compara(rapid, pensat);
  if (low.hi || late.length >= 3) out.push({ id: 'rellotge', title: 'El rellotge et juga en contra', stat: [low.hi && `Amb menys del 10 % del temps falles ${low.a} jugades; amb temps, ${low.b}.`, late.length > 0 && `Has perdut ${late.length} ${late.length === 1 ? 'partida' : 'partides'} per temps ${en}.`].filter(Boolean).join(' '), advice: 'Reserva el temps per a les posicions amb captures o amenaces, i juga de pressa les recaptures òbvies.', habit: 'Juga una partida amb increment i intenta arribar a la jugada 20 amb la meitat del temps.', cost: (low.hi ? low.cost : 0) + late.reduce((s, g) => { const w = an.get(g.id)!.win.at(-1) ?? 50; return s + (g.color === 'white' ? w : 100 - w); }, 0) / n, clar: low.z >= 2 || late.length >= 4, refs: low.hi ? refs(low.x) : late.slice(0, 3).map(g => ({ game: g.id })), match: c => low.x.some(e => c.id === `${e.g.id}:${e.m.ply}`) });
  if (fast.hi) out.push({ id: 'impuls', title: 'Jugues massa de pressa moments clau', stat: `Quan jugues en pocs segons falles ${fast.a} jugades; quan t’hi pares, ${fast.b}. No hi compto les recaptures.`, advice: 'Si hi ha captures o escacs possibles, atura’t i compara com a mínim dues jugades.', habit: 'Juga una partida i compara dues jugades candidates abans de cada decisió important.', cost: fast.cost, clar: fast.z >= 2, refs: refs(fast.x), match: c => fast.x.some(e => c.id === `${e.g.id}:${e.m.ply}`) });
  const pt = (g: Game) => (g.result === 'win' ? 1 : g.result === 'draw' ? 0.5 : 0), avg = games.reduce((s, g) => s + pt(g), 0) / games.length;
  for (const o of openings(games)) {
    const z = (avg - o.score) / Math.sqrt(Math.max(0.05, avg * (1 - avg)) / o.n); if (o.n < 6 || avg - o.score < 0.12 || z < 1) continue;
    const gs = games.filter(g => g.opening === o.name && g.color === o.color);
    out.push({ id: `obertura-${o.color}-${o.name}`, title: `${nom(o.name)} amb ${o.color === 'white' ? 'blanques' : 'negres'} et va malament`, stat: `Hi treus el ${pct(o.score * 100)} dels punts en ${o.n} partides; la teva mitjana és del ${pct(avg * 100)}.`, advice: 'Repassa les derrotes i mira en quina jugada comences a estar pitjor.', habit: `Repassa les primeres 10 jugades de la teva última derrota amb ${nom(o.name)}.`, cost: ((avg - o.score) * 100 * o.n) / games.length, clar: z >= 2, refs: gs.filter(g => g.result === 'loss').slice(0, 3).map(g => ({ game: g.id })), match: c => gs.some(g => g.id === c.gameId) });
  }
  return out.sort((a, b) => b.cost - a.cost);
}
export function openings(games: Game[]) {
  const m = new Map<string, { name: string; color: Game['color']; n: number; pts: number }>();
  for (const g of games) {
    if (!g.opening) continue; const k = g.color + g.opening, o = m.get(k) ?? { name: g.opening, color: g.color, n: 0, pts: 0 };
    o.n++; o.pts += g.result === 'win' ? 1 : g.result === 'draw' ? 0.5 : 0; m.set(k, o);
  }
  return [...m.values()].map(o => ({ ...o, score: o.pts / o.n })).sort((a, b) => b.n - a.n);
}
export type { Mistake };
