import { Chess } from 'chess.js';
import { addDays, catalan, dayStr, MIN_GAMES, playUci, review, winPct } from './core.ts';
import { deviations, extraType, type Deviation, type Drill } from './obertures.ts';
import { choose, FOCUS, startLevel, toCard, type Base } from './problemes.ts';
import { GOAL, goalFor, LEVELS, pick, strength, verdict, type Goal, type Level } from './rival.ts';
import { FINALS } from './finals.ts';
import { nom } from './noms.ts';
import { ICON, piece, play, thumb } from './aspecte.ts';
import { courseOf, CURSOS, nextCourse } from './cursos.ts';
import { nomLinia, pendents, seguent, seguentLinia } from './domini.ts';
import { compon, marca } from './pla.ts';
import { LLICONS } from './escola.ts';
import { CLASS, compare, mainReason, monday, REASON, week, type Reason } from './setmana.ts';
import { $, app, board, elo, esc, getEngine, go, kv, panel, planCheck, render, S, sanOf, startCards, weak, wire, X } from './main.ts';
import type { Card, Extra, Game, Line } from './types.ts';
import raw from './problemes.json';

/* ---------- Problemes públics ---------- */
const base = raw as unknown as Base;
export function puzzles(n: number, focus?: string): Card[] {
  if (n <= 0) return []; const t = dayStr();
  return choose(base, S.level || startLevel(elo()), S.seen, n, FOCUS[focus ?? ''] ?? [], `${t}:${S.seen.size}`).map(p => toCard(base, p, t));
}

/* ---------- Entrena: portada ---------- */
export function hub() {
  const due = [...S.cards.values()].filter(c => c.due <= dayStr()).length, dv = devs(), ok = FINALS.filter(f => S.finals[f.id]).length;
  const fila = (attr: string, p: string, name: string, sub: string, fet?: [number, number]) => `<li><button class="item fitxa" ${attr}><span class="casella">${piece(p.toLowerCase(), p < 'a')}</span><span><b>${name}</b><span class="mut">${sub}</span>${fet ? `<span class="bar"><i style="width:${(fet[0] / fet[1]) * 100}%"></i></span>` : ''}</span>${ICON.seg}</button></li>`;
  const grup = (t: string, l: string[]) => `<section class="grup"><h2>${t}</h2><ul class="list panell">${l.join('')}</ul></section>`, r = pendents(S.school, S.courses).length, ll = LLICONS.filter(l => S.school[`l:${l.id}`]).length, ob = Object.keys(S.courses).length;
  app.innerHTML = `<div class="wrap stackv ample"><h1>Què vols entrenar?</h1><div class="grups">
  ${grup('Cada dia', [fila('data-a="train"', 'P', 'Exercicis d’avui', due ? `${due} ${due === 1 ? 'pendent' : 'pendents'}, de les teves partides` : 'Problemes nous per als teus punts febles'), fila('data-x="vista:repas"', 'n', 'Repàs', r ? `${r} ${r === 1 ? 'cosa' : 'coses'} per recordar avui` : 'Avui no toca res')])}
  ${grup('Aprèn', [fila('data-x="vista:escola"', 'Q', 'Escola', `Tot el joc: ${ll} de ${LLICONS.length} lliçons`, [ll, LLICONS.length]), fila('data-x="llicons"', 'b', 'Domina les obertures', `Idea, variants i pla: ${ob} de ${CURSOS.length} començades`, [ob, CURSOS.length])])}
  ${grup('Practica', [fila('data-x="problemes"', 'R', 'Problemes', `${weak[0] && FOCUS[weak[0].id] ? 'Deu, sobretot del que més et costa' : 'Deu al teu nivell'}. Nivell ${S.level || startLevel(elo())}`), fila('data-x="vista:obertures"', 'p', 'Practica les obertures', dv.length ? `${dv.length} ${dv.length === 1 ? 'posició on et desvies' : 'posicions on et desvies'}` : 'Veuràs on et desvies'), fila('data-x="vista:finals"', 'K', 'Finals bàsics', `${ok} de ${FINALS.length} superats`, [ok, FINALS.length]), fila('data-x="partida"', 'q', 'Partida contra el motor', 'Al nivell que triïs')])}</div></div>`;
}

export function startTheme(themes: string[], n: number) {
  const f = new Set(themes.map(t => base.temes.indexOf(t))), t = dayStr(), lv = S.level || startLevel(elo());
  const l = base.llista.filter(p => p[4].some(x => f.has(x))).sort((a, b) => +S.seen.has(a[0]) - +S.seen.has(b[0]) || Math.abs(a[3] - lv) - Math.abs(b[3] - lv)).slice(0, n).map(p => toCard(base, p, t)); startCards(l); go('entrena');
}

/* ---------- Jugar contra el motor ---------- */
interface Log { no: string; san: string; best: string; drop: number }
interface Play { id: number; fen: string; side: Game['color']; level: Level; goal: Goal | null; title: string; tip: string; final?: string; back: string; chess: Chess; log: Log[]; start: number; now: number; busy: boolean; over: boolean; result: 'win' | 'loss' | 'draw' | null; pre?: Promise<Line>; hint?: string; error?: string }
let P: Play | null = null, uid = 0; const START = new Chess().fen();
export function startGame(o: { fen: string; side: Game['color']; back: string; goal?: Goal; title?: string; tip?: string; final?: string; level?: Level }) {
  const saved = (() => { try { return localStorage.getItem('entrenadora-rival') as Level | null; } catch { return null; } })();
  P = { id: ++uid, level: o.level ?? (saved && LEVELS[saved] ? saved : 'tu'), goal: o.goal ?? null, title: o.title ?? 'Contra el motor', tip: o.tip ?? '', final: o.final, back: o.back, fen: o.fen, side: o.side, chess: new Chess(o.fen), log: [], start: 50, now: 50, busy: true, over: false, result: null };
  go('joc'); begin(P);
}
const view = (p: Play, l: Line) => (p.side === 'white' ? winPct(l) : 100 - winPct(l));
const mineToMove = (p: Play) => p.chess.turn() === (p.side === 'white' ? 'w' : 'b');
const alive = (p: Play) => P === p && !p.over;
const judge = (p: Play) => (p.final ? 200_000 : 60_000);
async function guard(p: Play, f: () => Promise<void>) { try { await f(); } catch { if (P === p) { p.error = 'El motor s’ha aturat. Torna a començar la posició.'; p.busy = false; joc(); } } }
const begin = (p: Play) => guard(p, async () => {
  const l = (await (await getEngine()).urgent(p.fen, judge(p), 1))[0]; if (!alive(p)) return;
  p.start = p.now = view(p, l); p.goal ??= goalFor(p.start); if (mineToMove(p)) myTurn(p); else await reply(p);
});
function myTurn(p: Play) { p.busy = false; p.hint = undefined; p.pre = getEngine().then(e => e.urgent(p.chess.fen(), judge(p), 1)).then(l => l[0]); p.pre.catch(() => {}); if (S.view === 'joc') joc(); }
async function reply(p: Play) {
  p.busy = true; if (S.view === 'joc') joc();
  const s = strength(p.level, elo()), ls = await (await getEngine()).urgent(p.chess.fen(), s.nodes, s.multipv); if (!alive(p)) return;
  playUci(p.chess, pick(ls, p.chess.turn() === 'w', s.t)); if (ended(p)) return; myTurn(p);
}
function ended(p: Play): boolean {
  if (!p.chess.isGameOver()) return false;
  finish(p, p.chess.isCheckmate() ? (mineToMove(p) ? 'loss' : 'win') : 'draw'); return true;
}
function finish(p: Play, r: Play['result']) {
  p.over = true; p.busy = false; p.result = r; p.now = r === 'win' ? 100 : r === 'loss' ? 0 : r === 'draw' ? 50 : p.now;
  if (p.final && verdict(p.goal!, r, p.start, p.now).ok) { S.finals[p.final] = (S.finals[p.final] ?? 0) + 1; kv('finals', S.finals); }
  if (p.final) extraDone('final', p.final);
  if (S.view === 'joc') joc();
}
const move = (p: Play, uci: string) => guard(p, async () => {
  if (p.busy || !alive(p)) return; p.busy = true; p.hint = undefined; const f = p.chess.fen().split(' '), before = p.chess.fen(), m = playUci(p.chess, uci)!; joc();
  const was = await p.pre!; if (!alive(p)) return; let after: number;
  if (p.chess.isGameOver()) after = p.chess.isCheckmate() ? 100 : 50; else { after = view(p, (await (await getEngine()).urgent(p.chess.fen(), judge(p), 1))[0]); if (!alive(p)) return; }
  p.now = after; p.log.push({ no: `${f[5]}${f[1] === 'w' ? '.' : '…'}`, san: m.san, best: sanOf(before, was.pv[0]), drop: was.pv[0] === m.lan ? 0 : view(p, was) - after });
  if (ended(p)) return;
  if (p.goal === 'taules' && p.log.length >= 30 && after >= 40) return finish(p, null);
  await reply(p);
});
function joc() {
  const p = P; if (!p) return go('entrena');
  const v = p.over ? verdict(p.goal!, p.result, p.start, p.now) : null, bad = p.log.filter(x => x.drop >= 10).sort((a, b) => b.drop - a.drop).slice(0, 3), h = p.chess.history({ verbose: true }), last = h.at(-1);
  app.innerHTML = `<div class="wrap two top"><div class="stackv"><div class="board" id="b"></div>${h.length ? `<p class="small mut" style="text-align:center">${esc(h.slice(-6).map(x => catalan(x.san)).join(' '))}</p>` : ''}</div><div class="stackv"><h1 style="font-size:calc(30px*var(--k))">${esc(p.title)}</h1>
  <div class="say" aria-live="polite">${p.error ? `<p>${p.error}</p>` : v ? `<h3 class="${v.ok ? 'good' : 'bad'}">${v.title}</h3><p>Has començat amb un ${Math.round(p.start)} % de probabilitat de guanyar i acabes amb un ${Math.round(p.now)} %.</p>${bad.length ? `<p>${bad.length === 1 ? 'La jugada que t’ha costat més:' : 'Les jugades que t’han costat més:'}</p><ul class="why">${bad.map(x => `<li>${x.no} ${esc(catalan(x.san))}: era millor ${esc(catalan(x.best))}.</li>`).join('')}</ul>` : p.log.length ? '<p>No has fet cap error important.</p>' : ''}` : `<p>${p.goal ? GOAL[p.goal] : 'Preparo la posició…'}</p>${p.tip ? `<p>${esc(p.tip)}</p>` : ''}<p><b>${p.busy ? 'El motor pensa…' : `Et toca. Portes ${p.side === 'white' ? 'blanques' : 'negres'}.`}</b></p>`}</div>
  ${p.over || p.error ? `<div class="row"><button data-x="repeteix">Torna-ho a provar</button><button class="alt" data-x="surt">${p.back === 'entrena' && S.sess ? 'Torna a l’exercici' : p.back === 'partida' ? 'Torna a la partida' : p.back === 'avui' ? 'Continua el pla' : 'Surt'}</button></div>` : `<div class="row"><button class="alt" data-x="desfes" ${p.busy || !p.log.length ? 'disabled' : ''}>Desfés</button><button class="alt" data-x="pista" ${p.busy || p.hint ? 'disabled' : ''}>Pista</button><button class="alt" data-x="acaba" ${p.busy || !p.log.length ? 'disabled' : ''}>Acaba i valora</button></div>`}
  ${p.fen === START && !p.log.length && !p.error ? `<div class="stackv" style="gap:6px"><b>El teu color</b><div class="row tabs"><button data-x="color:white" aria-pressed="${p.side === 'white'}">Blanques</button><button data-x="color:black" aria-pressed="${p.side === 'black'}">Negres</button></div></div>` : ''}
  ${p.final ? '<p class="mut small">Als finals, el motor juga sempre al màxim.</p>' : `<div class="stackv" style="gap:6px"><b>Nivell del rival</b><div class="row tabs compact">${(Object.keys(LEVELS) as Level[]).map(k => `<button data-x="nivell:${k}" aria-pressed="${k === p.level}">${LEVELS[k]}</button>`).join('')}</div><p class="mut small">Els nivells són aproximats.</p></div>`}</div></div>`;
  const b = board($('#b'), p.chess.fen(), { side: p.side, last: last?.lan, play: p.busy || p.over || p.error ? undefined : u => { move(p, u); } });
  if (p.hint) b.setAutoShapes([{ orig: p.hint.slice(0, 2) as any, dest: p.hint.slice(2, 4) as any, brush: 'green' }]);
}

/* ---------- Finals ---------- */
function finals() {
  const nextF = FINALS.find(f => !S.finals[f.id]);
  app.innerHTML = `<div class="wrap stackv"><h1>Finals bàsics</h1><p class="mut">Juga cada posició fins al final contra el motor. Comença per dalt: els primers són els més bàsics.</p><ul class="list panell">${FINALS.map(f => { const n = S.finals[f.id]; return `<li><button class="item pic" data-x="final:${f.id}">${thumb(f.fen, f.side, !!n)}<span><b>${f.name}</b><span class="mut">${f.goal === 'guanyar' ? 'Guanyar' : 'Fer taules'} amb ${f.side === 'white' ? 'blanques' : 'negres'}</span></span><span class="small">${n ? `${n} ${n === 1 ? 'cop' : 'cops'}` : f === nextF ? '<b class="good">Ara toca</b>' : ''}</span></button></li>`; }).join('')}</ul></div>`;
}

/* ---------- Obertures ---------- */
let D: { d: Deviation; i: number; chess: Chess; note: string; failed: boolean; done: boolean; busy: boolean; plan: boolean } | null = null;
export const inDrill = () => !!D;
export const devs = () => deviations(S.games, S.an).filter(d => !S.drills[d.id]?.skip);
const saveDrill = (id: string, x: Drill) => { S.drills[id] = x; kv('obertures', S.drills); };
const lessonLink = (d: Deviation) => { const g = S.games.find(x => x.id === d.game), c = g && courseOf(g); return c ? `<div><button class="link" data-x="obre:${c.id}">Entén la idea de l’obertura</button></div>` : ''; };
function obertures() {
  if (D) return drill(); const t = dayStr(), l = devs(), by = new Map<string, Deviation[]>(); l.forEach(d => { const k = `${nom(d.opening)} amb ${d.color === 'white' ? 'blanques' : 'negres'}`; by.set(k, [...(by.get(k) ?? []), d]); });
  const count = (k: Deviation[]) => S.games.filter(g => g.opening === k[0].opening && g.color === k[0].color).length;
  app.innerHTML = `<div class="wrap stackv"><h1>Practica les obertures</h1><p class="mut">${l.length ? 'La primera jugada de cada partida on perds terreny. Practica-la des del començament fins que et surti sola.' : S.an.size ? 'No he trobat cap desviació important a les teves obertures.' : 'Encara no hi ha partides analitzades.'}</p>
  ${[...by].sort((a, b) => count(b[1]) - count(a[1])).map(([k, v]) => `<section class="stackv" style="gap:2px"><h2>${esc(k)}</h2><p class="mut small">${count(v)} ${count(v) === 1 ? 'partida' : 'partides'}</p>${lessonLink(v[0])}<ul class="list panell">${v.slice(0, 5).map(d => { const s = S.drills[d.id]; return `<li><button class="item" data-x="obertura:${esc(d.id)}"><span class="tick ${s && s.due > t ? 'on' : ''}">${s && s.due > t ? '✓' : ''}</span><span><b>Jugada ${(d.ply >> 1) + 1}: ${esc(catalan(sanOf(d.fen, d.mistake.played)))}</b><span class="mut">${d.games.length > 1 ? `T’ha passat en ${d.games.length} partides. ` : ''}Et costa uns ${Math.round(d.loss / d.games.length)} punts de probabilitat.</span></span><span class="small">${s ? (s.due > t ? 'Apresa' : 'Repassa-la') : 'Nova'}</span></button></li>`; }).join('')}</ul></section>`).join('')}</div>`;
}
/** Juga sol les respostes del rival fins que torna a tocar a la persona. */
function advance() { const x = D!; while (x.i < x.d.line.length && x.chess.turn() !== (x.d.color === 'white' ? 'w' : 'b')) playUci(x.chess, x.d.line[x.i++]); }
async function key(x: NonNullable<typeof D>) {
  const s = S.drills[x.d.id] ?? { box: 0, due: dayStr(), seen: 0 }; if (s.solutions) return;
  try {
    const white = x.d.color === 'white', ls = await (await getEngine()).urgent(x.d.fen, 300_000, 3), v = ls.map(l => (white ? winPct(l) : 100 - winPct(l))), ok = ls.filter((_, i) => v[0] - v[i] < 4).map(l => l.pv[0]);
    if (ok.includes(x.d.mistake.played)) saveDrill(x.d.id, { ...s, solutions: ok, skip: true }); else saveDrill(x.d.id, { ...s, solutions: ok });
  } catch { saveDrill(x.d.id, { ...s, solutions: [x.d.mistake.best] }); }
}
function drill() {
  if (D!.done || S.drills[D!.d.id]?.skip) extraDone('obertura', D!.d.id);
  const x = D!, at = x.i >= x.d.line.length, dr = S.drills[x.d.id], n = (x.i >> 1) + 1;
  app.innerHTML = `<div class="wrap two top"><div class="board" id="b"></div><div class="stackv"><h1 style="font-size:calc(30px*var(--k))">${esc(nom(x.d.opening))}</h1><p class="mut">Jugada ${n}${at ? '' : ` de ${(x.d.ply >> 1) + 1}`}</p>
  <div class="say" aria-live="polite">${dr?.skip ? '<h3>Aquesta jugada també era bona</h3><p>L’he mirat més a fons i la diferència és molt petita. La trec de la llista.</p>' : x.done ? `<h3 class="${x.failed ? '' : 'good'}">${x.failed ? 'Ara sí' : 'Correcte'}</h3>${panel(x.d.mistake, x.d.game)}` : x.busy ? '<p>Comprovo la jugada…</p>' : x.note ? `<p>${x.note}</p>` : at ? '<p><b>Aquí és on et desvies.</b> Quina és la bona?</p>' : '<p>Juga les teves jugades de sempre fins a la posició clau. El rival respon sol.</p>'}</div>
  <div class="row">${dr?.skip ? `<button data-x="llista">${x.plan ? 'Continua el pla' : 'Torna a la llista'}</button>` : x.done ? `<button data-x="llista">${x.plan ? 'Continua el pla' : 'Una altra'}</button><button class="alt" data-x="seguir">Continua contra el motor</button>` : `${at ? '<button class="alt" data-x="solucio">Mostra la solució</button>' : '<button class="alt" data-x="salta">Vés a la posició clau</button>'}<button class="alt" data-x="llista">Surt</button>`}</div></div></div>`;
  const b = board($('#b'), x.chess.fen(), { side: x.d.color, last: x.chess.history({ verbose: true }).at(-1)?.lan, play: x.done || x.busy || dr?.skip ? undefined : u => { drillMove(u); } });
  if (!at && x.note) b.setAutoShapes([{ orig: x.d.line[x.i].slice(0, 2) as any, dest: x.d.line[x.i].slice(2, 4) as any, brush: 'green' }]);
  if (x.done) wire(x.d.mistake, x.d.color);
}
async function drillMove(u: string) {
  const x = D!, say = (s: string) => esc(catalan(sanOf(x.chess.fen(), s)));
  if (x.i < x.d.line.length) {
    if (u !== x.d.line[x.i]) x.note = `En aquesta línia aquí jugues ${say(x.d.line[x.i])}. Segueix-la per arribar a la posició clau.`; else { playUci(x.chess, u); x.i++; x.note = ''; advance(); }
    return drill();
  }
  if (!S.drills[x.d.id]?.solutions) { x.busy = true; drill(); await key(x); x.busy = false; if (D !== x || S.view !== 'obertures') return; if (S.drills[x.d.id].skip) return drill(); }
  if (S.drills[x.d.id].solutions!.includes(u)) { play('be'); drillEnd(x, u, !x.failed); } else { play('mal'); x.note = `<b class="bad">${say(u)} no és la millor.</b> ${u === x.d.mistake.played ? 'És la que jugues normalment.' : 'Torna-ho a provar.'}`; if (!x.failed) { x.failed = true; score(x, false); } }
  drill();
}
function score(x: NonNullable<typeof D>, ok: boolean) { const s = S.drills[x.d.id]; saveDrill(x.d.id, { ...s, ...(({ box, due, seen }) => ({ box, due, seen }))(review(s as unknown as Card, ok, dayStr())) }); S.attempts.push({ date: dayStr(), card: `obertura:${x.d.id}`, ok }); kv('attempts', S.attempts); }
function drillEnd(x: NonNullable<typeof D>, u: string, ok: boolean) { playUci(x.chess, u); x.done = true; if (ok) score(x, true); else saveDrill(x.d.id, { ...S.drills[x.d.id], due: addDays(dayStr(), 1) }); }

/* ---------- Activitats del dia ---------- */
export function dailyPlan(min: 10 | 20 | 30, review?: string) {
  const t = dayStr(), dia = Math.round(Date.parse(t + 'T00:00Z') / 864e5), n = pendents(S.school, S.courses).length, x = (type: Extra['type'], id: string, name: string): Extra => ({ type, id, name, done: false });
  // Aprendre: l'escola i les obertures que es juguen s'alternen.
  const e = seguent(S.school, weak.map(w => w.id)), l = nextCourse(S.games, S.courses), v = seguentLinia(S.school, S.games, S.courses);
  const esc1 = e && x('escola', e.l.id, e.l.name), ob = l ? x('llico', l.id, l.name) : v && x('llico', `v:${v.c.id}:${v.k}`, `${v.c.name}: ${nomLinia(v.c, v.k)}`), torn = min === 30 ? dia % 3 === 2 : Math.floor(dia / 3) % 2 === 1, apren = torn ? ob ?? esc1 : esc1 ?? ob;
  // Practicar: on et desvies a les teves partides o un final.
  const d = devs().find(x => (S.drills[x.id]?.due ?? t) <= t), f = [...FINALS].sort((a, b) => (S.finals[a.id] ?? 0) - (S.finals[b.id] ?? 0))[0];
  const practica = extraType(weak[0]?.id, t, !!d, true) === 'obertura' ? x('obertura', d!.id, `${nom(d!.opening)}, jugada ${(d!.ply >> 1) + 1}`) : x('final', f.id, f.name);
  return compon(min, dia, { repas: n ? x('repas', 'repas', `${Math.min(6, n)} ${n === 1 ? 'línia o lliçó' : 'línies i lliçons'} per recordar`) : undefined, molts: n >= 5, apren, practica, review });
}
/** Compta haver-la acabat, encara que no surti bé. */
function extraDone(type: Extra['type'], id: string) { const p = S.plan, x = p?.extras.find(x => !x.done && x.type === type && x.id === id); if (x && p!.date === dayStr()) { x.done = true; planCheck(); } }

/** Qualsevol lliçó acabada val com a activitat del dia, també si el pla en proposava una altra. */
export function lessonDone(id: string, name: string, type: Extra['type'] = 'llico'): boolean {
  const p = S.plan; if (!p || p.date !== dayStr() || !marca(p, { type, id, name, done: true })) return false; planCheck(); return true;
}

/* ---------- Setmana ---------- */
let which: 'passada' | 'actual' = 'passada';
const weekOf = (start: string) => week(start, S.games, S.an, S.attempts, S.days, m => m.theme ?? null);
export function weekRow() {
  const s = addDays(monday(dayStr()), -7); if (S.weekSeen === s) return ''; const w = weekOf(s); if (!w.analysed && !w.attempts) return '';
  return `<button class="item plain say" data-x="resum"><span><b>Ja tens el resum de la setmana passada</b><span class="mut">Mira què ha millorat i en què centrar-te ara.</span></span>${ICON.seg}</button>`;
}
function setmana() {
  const start = addDays(monday(dayStr()), which === 'passada' ? -7 : 0), w = weekOf(start), was = weekOf(addDays(start, -7)), c = compare(w, was), f = (d: string) => new Date(d + 'T12:00').toLocaleDateString('ca', { day: 'numeric', month: 'long' });
  if (which === 'passada' && S.weekSeen !== start) { S.weekSeen = start; kv('setmana', start); }
  const sg = (n: number) => (n ? `${n > 0 ? '+' : '−'}${Math.abs(n)}` : 'igual'), pc = Object.entries(w.pace).filter(x => x[1].n >= 3).sort((a, b) => a[1].blunders - b[1].blunders), [t1, ...more] = w.top;
  app.innerHTML = `<section class="field"><div class="wrap stackv"><h1>${which === 'passada' ? 'La setmana passada' : 'Aquesta setmana'}</h1><p>Del ${f(start)} al ${f(addDays(start, 6))}</p><div class="kpis"><div><b class="num">${w.games}</b>${w.games === 1 ? 'partida' : 'partides'}</div><div><b class="num">${w.blunders === null ? '–' : w.blunders.toFixed(1).replace('.', ',')}</b>errors greus per partida</div><div><b class="num">${w.hit === null ? '–' : Math.round(w.hit) + ' %'}</b>encert als exercicis</div></div></div></section>
  <div class="wrap stackv" style="gap:28px"><div class="row tabs"><button data-x="setmana:passada" aria-pressed="${which === 'passada'}">Passada</button><button data-x="setmana:actual" aria-pressed="${which === 'actual'}">Actual</button></div>
  ${w.games ? `<section class="stackv" style="gap:6px"><h2>Resultats</h2><p>${w.win} ${w.win === 1 ? 'victòria' : 'victòries'}, ${w.draw} ${w.draw === 1 ? 'empat' : 'empats'} i ${w.loss} ${w.loss === 1 ? 'derrota' : 'derrotes'}.</p>${Object.entries(w.elo).map(([k, n]) => `<p>Elo en ${CLASS[k] ?? esc(k)}: <b class="${n < 0 ? 'bad' : n ? 'good' : ''}">${sg(n)}</b></p>`).join('')}</section>` : ''}
  ${pc.length > 1 ? `<section class="stackv" style="gap:6px"><h2>Errors greus segons el ritme</h2>${pc.map(([k, o]) => `<p>${(CLASS[k] ?? esc(k)).replace(/^./, c => c.toUpperCase())}: <b class="num">${o.blunders.toFixed(1).replace('.', ',')}</b> per partida <span class="mut">(${o.n} partides)</span></p>`).join('')}</section>` : ''}
  <section class="stackv" style="gap:6px"><h2>Què ha canviat</h2>${c.better.map(x => `<p><b class="good">Millor.</b> ${x}</p>`).join('')}${c.worse.map(x => `<p><b class="bad">Pitjor.</b> ${x}</p>`).join('')}${c.better.length + c.worse.length ? '' : '<p>No hi ha prou dades o cap canvi clar respecte a la setmana anterior.</p>'}</section>
  <section class="stackv"><h2>En què centrar-te</h2>${t1 ? `<p>El que més s’ha repetit: <b>${t1.name}</b>, ${t1.n} vegades en ${w.analysed} ${w.analysed === 1 ? 'partida analitzada' : 'partides analitzades'}.</p><p><b>Què fer-hi:</b> ${esc(t1.advice)}</p>${weak.some(x => x.id === t1.id) ? `<div><button data-w="${t1.id}">Entrena-ho</button></div>` : ''}${more.length ? `<p>També: ${more.map(x => `${x.name} (${x.n})`).join(' i ')}.</p>` : ''}` : `<p>${w.analysed ? 'Cap tipus d’error s’ha repetit prou per treure’n una conclusió.' : 'No hi ha partides analitzades d’aquesta setmana.'}${weak[0] ? ` En general, la teva prioritat continua sent: ${esc(weak[0].title.charAt(0).toLowerCase() + weak[0].title.slice(1))}.` : ''}</p>`}${w.vague ? `<p class="mut small">A part, hi ha ${w.vague} ${w.vague === 1 ? 'error' : 'errors'} de posició sense un tipus clar: jugades pitjors que una altra, però sense perdre cap peça.</p>` : ''}</section></div>`;
}

/* ---------- Motius al diagnòstic ---------- */
export function reasonsBlock() {
  const v = Object.values(S.reasons), n = v.length, m = mainReason(S.reasons); if (!n) return S.an.size >= MIN_GAMES ? '<h2>Per què falles, segons tu</h2><p class="mut">Quan repassis un error, marca si no l’havies vist, si el vas calcular malament o si anaves de pressa. Amb 5 marques ajustaré l’objectiu diari.</p>' : '';
  return `<h2>Per què falles, segons tu</h2>${(Object.keys(REASON) as Reason[]).map(k => { const c = v.filter(x => x === k).length; return `<div class="stackv" style="gap:4px"><p>${REASON[k].title}: <b class="num">${c}</b></p><div class="bar"><i style="width:${(c / n) * 100}%"></i></div></div>`; }).join('')}<p>${m ? `<b>Què fer-hi:</b> ${REASON[m].habit} Serà el teu objectiu diari a partir de demà.` : n < 5 ? `Marca’n ${5 - n} més i en trauré un objectiu diari.` : 'De moment no hi ha un motiu que destaqui.'}</p>`;
}

export const pantalles: Record<string, () => void> = { joc, finals, obertures, setmana };
queueMicrotask(() => Object.assign(X, {
  vista: (v: string) => { D = null; go(v); }, partida: () => startGame({ fen: new Chess().fen(), side: Math.random() < 0.5 ? 'white' : 'black', back: 'entrena', goal: 'igualtat', title: 'Partida contra el motor' }),
  final: (id: string) => { const f = FINALS.find(x => x.id === id)!; startGame({ fen: f.fen, side: f.side, back: 'finals', goal: f.goal, title: f.name, tip: f.tip, final: f.id, level: 'maxim' }); },
  color: (k: string) => { if (P!.side !== k) startGame({ ...P!, goal: P!.goal ?? undefined, side: k as Game['color'] }); },
  repeteix: () => { const p = P!; startGame({ ...p, goal: p.goal ?? undefined }); render(); }, surt: () => { const b = P?.back ?? 'entrena'; P = null; go(b); },
  desfes: () => { const p = P!; p.chess.undo(); p.chess.undo(); p.log.pop(); myTurn(p); }, acaba: () => finish(P!, null),
  pista: () => { const p = P!; p.pre!.then(l => { if (alive(p) && !p.busy) { p.hint = l.pv[0]; joc(); } }).catch(() => {}); },
  nivell: (k: string) => { P!.level = k as Level; try { localStorage.setItem('entrenadora-rival', k); } catch { /* sense emmagatzematge */ } joc(); },
  obertura: (id: string) => { const d = devs().find(x => x.id === id); if (!d) return; D = { d, i: 0, chess: new Chess(), note: '', failed: false, done: false, busy: false, plan: false }; advance(); key(D); render(); scrollTo(0, 0); },
  extra: (n: string) => { const x = S.plan!.extras[+n]; if (x.type === 'final') { X.final(x.id); P!.back = 'avui'; } else if (x.type === 'escola') { X.llico(x.id.replace(/^l:/, '')); } else if (x.type === 'repas') go('repas'); else if (x.type === 'llico') { if (x.id.startsWith('v:')) X.linia(x.id.slice(2)); else X.curs(x.id); } else if (devs().some(d => d.id === x.id)) { S.view = 'obertures'; X.obertura(x.id); D!.plan = true; go('obertures'); } else { extraDone('obertura', x.id); render(); } },
  salta: () => { const x = D!; while (x.i < x.d.line.length) playUci(x.chess, x.d.line[x.i++]); x.note = ''; drill(); },
  solucio: async () => { const x = D!; if (!S.drills[x.d.id]?.solutions) { x.busy = true; drill(); await key(x); x.busy = false; if (D !== x) return; } if (!S.drills[x.d.id].skip) { if (!x.failed) { x.failed = true; score(x, false); } drillEnd(x, S.drills[x.d.id].solutions![0], false); } drill(); },
  seguir: () => { const x = D!; startGame({ fen: x.chess.fen(), side: x.d.color, back: 'obertures' }); }, llista: () => { const plan = D?.plan; D = null; if (plan) go('avui'); else render(); scrollTo(0, 0); },
  resum: () => { which = 'passada'; go('setmana'); }, setmana: (k: string) => { which = k as typeof which; setmana(); },
}));
