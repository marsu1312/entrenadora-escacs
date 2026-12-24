import '@fontsource-variable/familjen-grotesk';
import 'chessground/assets/chessground.base.css';
import 'chessground/assets/chessground.cburnett.css';
import './style.css';
import { Chess, type Move, type Square } from 'chess.js';
import { Chessground } from 'chessground';
import type { Api } from 'chessground/api';
import type { Key } from 'chessground/types';
import { mostra, analyse, catalan, dayStr, firstTries, addDays, diagnose, fromPgn, makeCards, MIN_GAMES, openings, playUci, review, session, streak, type Weakness } from './core.ts';
import { CURSOS } from './cursos.ts';
import { FINALS } from './finals.ts';
import { DB, STORES } from './db.ts';
import { clue, comment, goodMoves, refute, rivalErrors, type Comment } from './comenta.ts';
import { detail, lines, themeOf, threats } from './explica.ts';
import { sync } from './api.ts';
import { accepts, extend, positionAt, solutionsAt } from './combinacio.ts';
import { mainReason, REASON, type Reason } from './setmana.ts';
import type { Drill } from './obertures.ts';
import { adjust, startLevel } from './problemes.ts';
import { dailyPlan, hub, inDrill, pantalles, puzzles, reasonsBlock, startGame, weekRow } from './pantalles.ts';
import { inLesson } from './formacio.ts';
import { inAula } from './aula.ts';
import { acabat, compta, actualitza, barreja, EXPLICA, grup, MINUTS } from './pla.ts';
import type { Memoria } from './domini.ts';
import { LLICONS } from './escola.ts';
import { nom } from './noms.ts';
import { LOGO, changed, ICON, lastWeek, look, marks, path, play, TAULERS, TEMES, type Tauler, type Tema } from './aspecte.ts';
import { comprova, comprovable } from './objectiu.ts';
import { evolucio, MIN_EVO } from './evolucio.ts';
import { keepAwake, keepData, lliscar, offline, watchVersion } from './mobil.ts';
import type { Analysis, Attempt, Card, DayPlan, Game, Mistake, Prefs } from './types.ts';
import type { Engine } from './engine.ts';

export const $ = <T extends HTMLElement = HTMLElement>(s: string, r: ParentNode = document) => r.querySelector<T>(s)!;
export const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const DEMO = 'exemple', BATCH = 30; export const app = $('#app');
const store = { get(k: string) { try { return localStorage.getItem(k); } catch { return null; } }, set(k: string, v: string | null) { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* sense emmagatzematge */ } } };
const dec = (n: number, d = 1) => n.toFixed(d).replace('.', ',');
export const date = (t: number) => new Date(t * 1000).toLocaleDateString('ca', { day: 'numeric', month: 'short' });
const CLS: Record<string, string> = { bullet: 'Bullet', blitz: 'Blitz', rapid: 'Ràpides', daily: 'Diàries' };
const RES = { win: 'Victòria', loss: 'Derrota', draw: 'Taules' };

export const S = {
  user: '', demo: false, db: null as DB | null, games: [] as Game[], an: new Map<string, Analysis>(), cards: new Map<string, Card>(), attempts: [] as Attempt[],
  plan: null as DayPlan | null, days: [] as string[], months: [] as string[], limit: BATCH, lastSync: 0, bad: new Set<string>(),
  syncing: false, paused: false, running: false, msg: '', progress: '', view: 'avui', gameId: '', at: 0, focus: '', sess: null as Sess | null, cls: '', shown: 40,
  reasons: {} as Record<string, Reason>, drills: {} as Record<string, Drill>, finals: {} as Record<string, number>, level: 0, solved: 0, seen: new Set<string>(), weekSeen: '', saved: '', update: false, courses: {} as Record<string, number>, school: {} as Memoria, prefs: { size: 'normal', plan: 'complet' } as Prefs,
};
const SCALE: Record<Prefs['size'], number> = { normal: 1, gran: 1.18, 'molt-gran': 1.35 };
function applySize() { const r = document.documentElement; r.style.setProperty('--k', String(SCALE[S.prefs.size] ?? 1)); r.toggleAttribute('data-big', S.prefs.size !== 'normal'); look(S.prefs); }
interface Sess { list: Card[]; i: number; failed: boolean; solved: boolean; tries: number; ok: number; total: number; note: string; hint: 0 | 1 | 2; showed: boolean; step: number; alt?: string; wait: boolean; puzzles?: boolean; res: (boolean | undefined)[]; mark?: [string, boolean] }
export let weak: Weakness[] = [], cg: Api | null = null, epoch = 0;
export const kv = (k: string, v: unknown) => S.db!.put('kv', [[k, v]]).catch(() => { S.msg = 'No s’han pogut desar les dades en aquest navegador. Fes una còpia des de Configuració.'; status(); });

/* ---------- Dades ---------- */
async function load(user: string) {
  epoch++; S.db?.close(); const db = await DB.open(user), demo = user === DEMO;
  Object.assign(S, { user, demo, db, games: [], an: new Map(), cards: new Map(), attempts: [], plan: null, days: [], months: [], limit: BATCH, lastSync: 0, bad: new Set(), msg: '', progress: '', sess: null, focus: '', cls: '', syncing: false, running: false, paused: false, shown: 40 });
  S.games = (await db.all<Game>('games')).map(x => x[1]); (await db.all<Analysis>('analyses')).forEach(([k, v]) => S.an.set(k, v)); (await db.all<Card>('cards')).forEach(([k, v]) => S.cards.set(k, v));
  const m = new Map(await db.all<any>('kv'));
  S.attempts = m.get('attempts') ?? []; S.plan = actualitza(m.get('plan')); S.days = m.get('days') ?? []; S.months = m.get('months') ?? []; S.limit = m.get('limit') ?? BATCH; S.lastSync = m.get('lastSync') ?? 0;
  S.reasons = m.get('motius') ?? {}; S.drills = m.get('obertures') ?? {}; S.finals = m.get('finals') ?? {}; S.level = m.get('nivell') ?? 0; S.solved = m.get('resolts') ?? 0; S.seen = new Set(m.get('vistos') ?? []); S.courses = m.get('cursos') ?? {}; S.school = m.get('escola') ?? {}; S.saved = m.get('copia') ?? ''; S.weekSeen = m.get('setmana') ?? ''; S.prefs = { size: 'normal', plan: 'complet', ...m.get('prefs') }; applySize();
  if (demo && !S.games.length) {
    const d = (await import('./demo.json')).default as unknown as { games: Game[]; analyses: Analysis[]; cards: Card[] }, now = Date.now() / 1000;
    await addGames(d.games.map(g => ({ ...g, endTime: now + g.endTime })));
    d.analyses.forEach(a => S.an.set(a.id, a)); await db.put('analyses', d.analyses.map(a => [a.id, a])); await addCards(d.cards);
  }
  sortGames(); refresh(); store.set('entrenadora-usuari', user);
  if (!demo) keepData();
  setTimeout(sortOld, 1500);
  if (!db.persistent) S.msg = 'Aquest navegador no permet desar dades: el progrés es perdrà en tancar la pàgina.';
}
const sortGames = () => S.games.sort((a, b) => b.endTime - a.endTime);
async function addGames(g: Game[]) {
  const have = new Set(S.games.flatMap(x => [x.id, x.url || x.id])), add = g.filter(x => !have.has(x.id) && !(x.url && have.has(x.url)));
  S.games.push(...add); sortGames(); await S.db!.put('games', add.map(x => [x.id, x])); return add.length;
}
async function addCards(c: Card[]) { const add = c.filter(x => !S.cards.has(x.id)); add.forEach(x => S.cards.set(x.id, x)); await S.db!.put('cards', add.map(x => [x.id, x])); }
let evo: ReturnType<typeof evolucio> = { n: 0, ritme: '', ara: 0, abans: 0, l: [] };
const num1 = (n: number) => dec(n);
const FLETXA = { millor: 'Millores', pitjor: 'Ha empitjorat', igual: 'Sense canvi clar' };
/** Exercicis propis d'aquest tipus fets l'últim mes. */
const fets = (w: Weakness) => { const d = addDays(dayStr(), -30), ids = new Set([...S.cards.values()].filter(w.match).map(c => c.id)); return firstTries(S.attempts).filter(a => a.date > d && ids.has(a.card)).length; };
function millora() {
  const f = evo.ritme ? ` ${evo.ritme === 'bullet' || evo.ritme === 'blitz' ? 'de ' : ''}${evo.ritme}` : '';
  if (!evo.l.length) return `<section class="grup"><h2>Estàs millorant?</h2><div class="say"><p>Per dir-t’ho sense enganyar-te em calen ${MIN_EVO} partides analitzades del mateix ritme. En tinc ${evo.n}.</p></div></section>`;
  const ord = [evo.l[0], ...weak.flatMap(w => evo.l.find(x => x.id === w.id) ?? []), ...evo.l.slice(1)].filter((x, i, l) => l.indexOf(x) === i).slice(0, 5), max = Math.max(...ord.flatMap(x => [x.abans, x.ara]), 0.1);
  return `<section class="grup"><h2>Estàs millorant?</h2><p class="mut small">Les ${evo.ara} últimes partides${f} comparades amb les ${evo.abans} anteriors. Menys errors és millor.</p><ul class="list panell">${ord.map(x => `<li class="evo ${x.canvi}"><b>${esc(x.name.charAt(0).toUpperCase() + x.name.slice(1))}</b><span class="estat">${FLETXA[x.canvi]}</span>${([['Abans', x.abans], ['Ara', x.ara]] as const).map(([t, v]) => `<span class="evo-f"><span>${t}</span><span class="bar"><i style="width:${(v / max) * 100}%"></i></span><span class="num">${num1(v)}</span></span>`).join('')}</li>`).join('')}</ul><p class="mut small">Errors per partida. «Sense canvi clar» vol dir que la diferència pot ser casualitat. Que millorin els números no demostra que sigui només per l’entrenament.</p></section>`;
}
function refresh() { evo = evolucio(S.games, S.an, m => m.theme ?? null); weak = diagnose(S.games, S.an, m => m.theme ?? null); ensurePlan(); miraObjectiu(); }
const sortErrors = (a: Analysis) => { const l = a.mistakes.filter(m => m.kind === 'posicio' && m.theme === undefined); l.forEach(m => (m.theme = themeOf(m))); return l.length > 0; };
/** Classifica un sol cop les anàlisis antigues, de la més nova a la més vella i sense encallar la pantalla. */
async function sortOld() {
  const e = epoch, db = S.db!; let n = 0;
  for (const g of [...S.games]) { const a = S.an.get(g.id); if (!a || !sortErrors(a)) continue; n++; await db.put('analyses', [[g.id, a]]).catch(() => {}); await new Promise(r => setTimeout(r, 25)); if (e !== epoch) return; }
  if (n) { refresh(); render(true); if (S.view === 'setmana') render(); }
}
/** Tres quarts d'exercicis propis i la resta de problemes públics; si en falten de propis, més problemes. */
const cardsToday = (n: number) => { const own = session([...S.cards.values()], dayStr(), Math.ceil(n * 0.75), weak[0]?.match); return [...own, ...puzzles(n - own.length, weak[0]?.id)]; };
export const elo = () => S.games.find(g => g.rating && g.timeClass !== 'daily')?.rating ?? 0;
function ensurePlan() {
  const t = dayStr(), p = S.plan, min = MINUTS[S.prefs.plan];
  if (p?.date === t && (p.target || p.done || p.complete)) { if (!p.complete && S.an.size && !p.extras.length && !p.reviewed) { const n = dailyPlan(min, pickReview()); p.review = n.review; p.extras = n.extras; } return; }
  const n = S.an.size ? dailyPlan(min, pickReview()) : { exercicis: min === 10 ? 5 : 8, extras: [] };
  const mr = mainReason(S.reasons);
  S.plan = { date: t, min, objectiu: mr ? undefined : weak[0]?.id, inici: Date.now() / 1000, target: cardsToday(n.exercicis).length, done: 0, review: n.review, reviewed: false, habit: (mr && REASON[mr].habit) ?? weak[0]?.habit ?? 'Juga una partida i, abans de cada jugada, mira els escacs i les captures de tots dos bàndols.', habitDone: false, complete: false, extras: n.extras };
  if (S.an.size) kv('plan', S.plan);
}
const EXTRA = { llico: 'Aprèn una obertura', obertura: 'Practica una obertura', final: 'Practica un final', escola: 'Lliçó de l’escola', repas: 'Repassa el que has après' };
/** Canviar de pla adapta el d'avui, si encara no està acabat; el que ja és fet compta. */
function switchPlan(plan: Prefs['plan']) {
  S.prefs.plan = plan; kv('prefs', S.prefs); const p = S.plan; if (!p || p.complete || !S.an.size) return;
  const n = dailyPlan(MINUTS[plan], p.review ?? pickReview()); p.min = MINUTS[plan]; p.target = p.done + cardsToday(Math.max(0, n.exercicis - p.done)).length;
  if (!p.reviewed) p.review = n.review; p.extras = barreja(p.extras.filter(x => x.done), n.extras); planCheck();
}
/** Si després de començar el pla hi ha una partida analitzada, l'app mira sola si s'ha complert l'objectiu. */
function miraObjectiu() {
  const p = S.plan; if (!p || p.date !== dayStr() || p.min === 10 || p.habitDone || !comprovable(p.objectiu)) return;
  for (const g of S.games.filter(g => g.endTime > (p.inici ?? Infinity) && S.an.has(g.id)).sort((a, b) => a.endTime - b.endTime)) { const c = comprova(p.objectiu, g, S.an.get(g.id)!); if (!c) continue; p.habitDone = true; p.resultat = `${c.ok ? 'Aconseguit' : 'Encara no'} contra ${g.opp}: ${c.text}.`; planCheck(); return; }
}
function pickReview() {
  const done: string[] = JSON.parse(store.get('entrenadora-repassades:' + S.user) ?? '[]'), c = S.games.filter(g => S.an.get(g.id)?.mistakes.some(m => m.sev !== 'imprecisio') && !done.includes(g.id));
  return (c.find(g => g.result === 'loss') ?? c[0])?.id;
}
export function planCheck() {
  const p = S.plan!, ok = acabat(p);
  if (ok) p.complete = true; if ((ok || compta(p)) && !S.days.includes(p.date)) { S.days.push(p.date); kv('days', S.days); }
  kv('plan', p);
}

/* ---------- Sincronització i anàlisi ---------- */
/** `callat`: comprovació automàtica en tornar a l'app; només avisa si hi ha partides noves. */
let provat = 0;
async function doSync(callat = false) {
  if (S.syncing || S.demo) return; provat = Date.now(); if (callat && !navigator.onLine) return; if (!navigator.onLine) { S.msg = 'Sense connexió: pots entrenar igualment, i les partides noves es baixaran després.'; status(); runAnalysis(); return; } const e = epoch; S.syncing = true; S.msg = ''; S.progress = callat ? '' : 'Busco les teves partides a Chess.com…'; status();
  try {
    let n = 0;
    await sync(S.user, S.months, async (g, closed, i, tot) => {
      if (e !== epoch) throw new Error('canvi'); n += await addGames(g); if (closed) { S.months.push(closed); await kv('months', S.months); }
      if (!callat) S.progress = `Baixant partides: mes ${i} de ${tot}`; refresh(); render(true);
    });
    if (e !== epoch) return;
    S.lastSync = Date.now(); kv('lastSync', S.lastSync); S.msg = n ? `${n} ${n === 1 ? 'partida nova' : 'partides noves'}.` : callat ? '' : S.games.length ? 'No hi ha partides noves.' : 'No he trobat cap partida estàndard dels últims 3 mesos.';
  } catch (x) { if (e !== epoch) return; S.msg = callat ? '' : (x as Error).message; }
  S.syncing = false; S.progress = ''; refresh(); render(true); runAnalysis();
}
let engine: Engine | null = null;
export const getEngine = async () => (engine ??= (await import('./worker.ts')).startEngine());
const pending = () => S.games.slice(0, S.limit).filter(g => !S.an.has(g.id) && !S.bad.has(g.id));
async function runAnalysis() {
  if (S.running || S.paused || S.demo || !pending().length) return; const e = epoch; S.running = true; keepAwake(true);
  try {
    const eng = await getEngine();
    for (let g; !S.paused && e === epoch && (g = pending()[0]);) {
      const left = pending().length;
      const show = (f: number) => { if (e === epoch) { S.progress = `Analitzant contra ${g!.opp}: ${Math.round(f * 100)} % · ${left} ${left === 1 ? 'pendent' : 'pendents'}`; status(); } };
      show(0); let a: Analysis;
      try { a = await analyse(g, eng.evaluate, show); } catch (x) { if (/motor/i.test((x as Error).message)) throw x; S.bad.add(g.id); continue; }
      if (e !== epoch) return;
      sortErrors(a); S.an.set(g.id, a); await S.db!.put('analyses', [[g.id, a]]); await addCards(makeCards(g, a, dayStr())); refresh(); render(true);
    }
  } catch (x) { engine = null; if (e === epoch) { S.paused = true; S.msg = `L’anàlisi s’ha aturat: ${(x as Error).message}. Pots reprendre-la.`; } }
  if (e !== epoch) return; S.running = false; keepAwake(false); S.progress = ''; status();
}

/* ---------- Tauler ---------- */
const other = { white: 'black', black: 'white' } as const;
const calm = matchMedia('(prefers-reduced-motion:reduce)');
let was: { fen: string; side: Game['color'] } | null = null;
/** Recorda la posició que es veia per poder animar el pas a la següent. */
function drop() { if (!cg) return; was = { fen: cg.getFen(), side: cg.state.orientation as Game['color'] }; cg.destroy(); cg = null; }
export function board(el: HTMLElement, fen: string, o: { side: Game['color']; last?: string; play?: (uci: string) => void; arrows?: [string, string][]; mark?: [string, boolean] }) {
  drop(); const n = was?.side === o.side ? changed(was.fen, fen) : 0, from = n > 0 && n <= 4 ? was!.fen : ''; was = null;
  const c = new Chess(fen), dests = new Map<Key, Key[]>();
  if (o.play) for (const m of c.moves({ verbose: true })) dests.set(m.from as Key, [...(dests.get(m.from as Key) ?? []), m.to as Key]);
  const turn = c.turn() === 'w' ? 'white' : 'black';
  el.innerHTML = '<div></div>';
  cg = Chessground(el.firstElementChild as HTMLElement, {
    fen: from || fen, orientation: o.side, highlight: { custom: o.mark ? new Map([[o.mark[0] as Key, o.mark[1] ? 'be' : 'mal']]) : undefined }, animation: { enabled: !calm.matches, duration: 180 }, turnColor: turn, check: c.isCheck(), lastMove: o.last ? [o.last.slice(0, 2) as Key, o.last.slice(2, 4) as Key] : undefined, viewOnly: !o.play, coordinates: true,
    movable: { free: false, color: o.play ? turn : undefined, dests, showDests: true, events: { after: (a, b) => {
      const p = c.get(a as Square);
      if (p?.type === 'p' && /[18]$/.test(b)) {
        const d = document.createElement('div'); d.className = 'promo'; d.innerHTML = [['q', 'Dama'], ['r', 'Torre'], ['b', 'Alfil'], ['n', 'Cavall']].map(([k, n]) => `<button data-p="${k}">${n}</button>`).join('');
        d.onclick = ev => { const k = (ev.target as HTMLElement).dataset.p; if (k) { d.remove(); o.play!(a + b + k); } }; el.append(d); $('button', d).focus();
      } else o.play!(a + b);
    } } },
    premovable: { enabled: false }, drawable: { enabled: false, autoShapes: (o.arrows ?? []).map(([u, brush]) => ({ orig: u.slice(0, 2) as Key, dest: u.slice(2, 4) as Key, brush })) },
  });
  if (from) { cg.set({ fen, check: c.isCheck(), lastMove: o.last ? [o.last.slice(0, 2) as Key, o.last.slice(2, 4) as Key] : undefined }); const count = (f: string) => f.split(' ')[0].replace(/[\d/]/g, '').length; if (!o.mark) play(count(from) > count(fen) ? 'captura' : 'mou'); }
  return cg;
}

/* ---------- Explicació d'un error ---------- */
const V = { l: { bad: [], good: [] } as { bad: Move[]; good: Move[] }, ply: 0, which: 'good' as 'bad' | 'good', i: 0, side: 'white' as Game['color'], arrows: [] as [string, string][] };
const known = new Map<string, { bad?: string; good?: string }>();
/** La variant es mou al tauler gran, que sempre queda a la vista. */
const VARIANT = `<div class="variant"><button class="alt" data-vs="-1" aria-label="Enrere en la variant">${ICON.ant}</button><p id="vm" aria-live="polite"></p><button class="alt" data-vs="1" aria-label="Endavant en la variant">${ICON.seg}</button></div>`;
export function panel(m: Mistake, game: string) {
  const d = detail(m), P = esc(catalan(sanOf(m.fen, m.played))), G = esc(catalan(sanOf(m.fen, m.best))), ul = (x: string[]) => x.map(t => `<li>${esc(t)}</li>`).join('');
  return `<p>${esc(d.lead)}</p><div class="tabs dos"><button data-v="bad" aria-pressed="true">${P}: què falla</button><button data-v="good" aria-pressed="false">${G}: la millor</button></div>${VARIANT}
  <ul class="why" data-p="bad"><li id="tbad" hidden></li>${ul(d.bad)}</ul><ul class="why" data-p="good" hidden>${ul(d.good)}<li id="tgood" hidden></li></ul>
  ${d.tip ? `<p class="consell"><b>Per la pròxima:</b> ${esc(d.tip)}</p>` : ''}
  <h4>Per què et va passar?</h4><div class="row tabs compact">${(Object.keys(REASON) as Reason[]).map(k => `<button data-r="${esc(`${k}|${game}:${m.ply}`)}" aria-pressed="${S.reasons[`${game}:${m.ply}`] === k}">${REASON[k].short}</button>`).join('')}</div>`;
}
/** Les amenaces es calculen en obrir l'error; la resta de l'explicació surt a l'instant. */
export async function wire(m: Mistake, side: Game['color']) {
  Object.assign(V, { l: lines(m), ply: m.ply, side, which: 'bad', i: -1, arrows: [[m.played, 'red'], [m.best, 'green']] }); drawVar(false);
  const none = () => { const u = document.querySelector('[data-p=bad]'); if (u && !u.querySelector('li:not([hidden])')) u.innerHTML = '<li>Avança la variant amb la fletxa per veure què passa.</li>'; };
  const k = m.fen + m.played, box = $('#tbad');
  try { if (!known.has(k)) known.set(k, await threats(m, (await getEngine()).urgent)); } catch { none(); return; }
  if (!box.isConnected) return; const t = known.get(k)!;
  for (const [id, x] of [['#tbad', t.bad], ['#tgood', t.good]] as const) if (x) { $(id).textContent = x; $(id).hidden = false; }
  none();
}
function drawVar(mou = true) {
  const l = V.l[V.which]; V.i = Math.max(-1, Math.min(l.length - 1, V.i)); const x = l[V.i], n = V.ply;
  document.querySelectorAll<HTMLElement>('[data-v]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === V.which)));
  document.querySelectorAll<HTMLElement>('[data-p]').forEach(b => (b.hidden = b.dataset.p !== V.which));
  $<HTMLButtonElement>('[data-vs="-1"]').disabled = V.i < 0; $<HTMLButtonElement>('[data-vs="1"]').disabled = V.i >= l.length - 1;
  const vm = $('#vm'); vm.innerHTML = l.map((y, i) => { const p = n + i, no = !(p % 2) ? `${(p >> 1) + 1}. ` : i ? '' : `${(p >> 1) + 1}… `, t = no + esc(catalan(y.san)); return i === V.i ? `<b>${t}</b>` : t; }).join(' ');
  const b = vm.querySelector('b'); vm.scrollLeft = b ? b.offsetLeft - vm.clientWidth / 2 : 0; if (!mou || !cg || !l.length) return;
  const bar = document.querySelector('#ara'); if (bar) bar.classList.toggle('fora', V.i >= 0);
  const first = l[0], before = cg.getFen(); cg.set({ fen: x ? x.after : first.before, orientation: V.side, viewOnly: true, movable: { color: undefined, dests: new Map() }, highlight: { custom: new Map() }, lastMove: x ? [x.from, x.to] as Key[] : undefined, check: x ? /[+#]/.test(x.san) : new Chess(first.before).isCheck(), turnColor: (x ? x.color === 'b' : first.color === 'w') ? 'white' : 'black' });
  cg.setAutoShapes(x ? [] : V.arrows.map(([u, brush]) => ({ orig: u.slice(0, 2) as Key, dest: u.slice(2, 4) as Key, brush })));
  if (x && before !== cg.getFen()) play(x.captured ? 'captura' : 'mou');
}

/* ---------- Comentari de qualsevol jugada ---------- */
const comments = new Map<string, Comment>(); let asked = '';
function commentHtml(c: Comment) {
  const P = esc(catalan(c.played[0].san)), G = c.better.length ? esc(catalan(c.better[0].san)) : '';
  return `<p>${esc(c.lead)}</p>${G ? `<div class="tabs dos"><button data-v="bad" aria-pressed="true">Després de ${P}</button><button data-v="good" aria-pressed="false">Amb ${G}</button></div>` : ''}${VARIANT}<ul class="why">${c.facts.map(t => `<li>${esc(t)}</li>`).join('')}</ul>${c.next.length ? `<h4>${c.nextTitle}</h4><ul class="why">${c.next.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}`;
}
async function loadComment(g: Game, h: Move[], ply: number) {
  const k = `${g.id}:${ply}`, box = $('#com'), mine = h[ply].color === (g.color === 'white' ? 'w' : 'b');
  try {
    if (!comments.has(k)) { box.innerHTML = '<p>Ho miro…</p>'; comments.set(k, await comment(h[ply], h[ply - 1], h[ply + 1], mine, (await getEngine()).urgent)); }
    if (!box.isConnected) return; const c = comments.get(k)!; box.innerHTML = commentHtml(c); Object.assign(V, { l: { bad: c.played, good: c.better }, ply, side: g.color, which: 'bad', i: -1, arrows: [[h[ply].lan, 'blue']] }); drawVar(false);
  } catch { if (box.isConnected) box.innerHTML = '<p>El motor no ha respost. Torna-ho a provar.</p>'; }
}
/** Busca les jugades bones quan s'obre la partida, darrere de tot el que la persona demani. */
const looking = new Set<string>();
async function findGood(g: Game, h: Move[]) {
  const a = S.an.get(g.id)!, e = epoch; if (a.good || looking.has(g.id)) return; looking.add(g.id);
  try { const good = await goodMoves(h, a.win, g.color === 'white', (await getEngine()).evaluate, () => e === epoch && S.view === 'partida' && S.gameId === g.id); if (good && e === epoch) { a.good = good; await S.db!.put('analyses', [[g.id, a]]); if (S.view === 'partida' && S.gameId === g.id) goodChips(g, h); } } catch { const b = document.querySelector('#good'); if (b) b.innerHTML = ''; }
  looking.delete(g.id);
}
const chip = (h: Move[], ply: number, extra = '') => `<button data-ply="${ply}" aria-pressed="${ply === S.at}">${(ply >> 1) + 1}${ply % 2 ? '…' : '.'} ${esc(catalan(h[ply].san))}${extra}</button>`;
function goodChips(g: Game, h: Move[]) {
  const b = document.querySelector('#good'), x = S.an.get(g.id)?.good; if (!b) return;
  b.innerHTML = `<h3>Les teves jugades bones</h3>${!x ? '<p class="mut small">Les estic buscant…</p>' : x.length ? `<div class="moments">${x.map(m => chip(h, m.ply)).join('')}</div>` : '<p class="mut small">En aquesta partida no n’hi ha cap que fos l’única bona i difícil de veure.</p>'}`;
}

/* ---------- Pantalles ---------- */
const NAV = [['avui', 'Avui'], ['entrena', 'Entrena'], ['partides', 'Partides'], ['diagnostic', 'Diagnòstic'], ['progres', 'Progrés']];
export function status() {
  const busy = S.syncing || S.running, left = S.user && !S.demo ? pending().length : 0, el = $('#status');
  const act = S.running && !S.paused ? '<button class="link" data-a="pause">Atura</button>' : S.paused && left ? '<button class="link" data-a="resume">Reprèn</button>' : S.msg ? '<button class="link" data-a="clear">D’acord</button>' : S.update && !busy ? '<button class="link" data-a="reload">Actualitza</button>' : '';
  const text = S.demo ? 'Dades d’exemple: partides generades per ordinador.' : S.paused && left && !S.msg ? `Anàlisi aturada · ${left} pendents` : busy ? S.progress : S.msg || (S.update ? 'Hi ha una versió nova de l’app.' : '');
  el.innerHTML = S.user && text ? `<div><span>${esc(text)}</span>${S.demo ? '<button class="link" data-a="leave">Posa el meu usuari</button>' : act}</div>` : '';
}
/** A les pantalles interiors, el títol deixa lloc al botó de tornar: a la pantalla d'inici del mòbil no n'hi ha cap altre. */
function header() {
  const back = ['joc', 'obertures', 'finals', 'formacio', 'linia', 'escola', 'repas', 'partida', 'setmana', 'configuracio'].includes(S.view) || (S.view === 'entrena' && S.sess);
  $('#top').innerHTML = S.user ? `<div>${back ? `<button class="back" data-a="back">${ICON.ant}Torna</button>` : `<b class="marca">${LOGO}Gàmbit</b>`}${S.view === 'configuracio' ? '' : `<a class="ajust" href="#configuracio" aria-label="Configuració">${ICON.ajusta}</a>`}</div>` : '';
}
let from = 'partides';
function goBack() {
  const v = S.view;
  if (v === 'joc') X.surt(''); else if (v === 'obertures' && inDrill()) X.llista(''); else if (v === 'formacio' && inLesson()) X.tornaobertura(''); else if (v === 'linia') X.tornalinia(''); else if (v === 'escola' && inAula()) X.llistaescola(''); else if (v === 'entrena') X.hub('');
  else go(v === 'partida' ? from : v === 'setmana' ? 'progres' : v === 'configuracio' ? 'avui' : 'entrena');
}
/** soft: actualització de fons; no toca les pantalles on s'està jugant o escrivint. */
export function render(soft = false) {
  status(); if (soft && !['avui', 'partides', 'diagnostic', 'progres'].includes(S.view)) return;
  drop();
  header();
  $('#nav').innerHTML = S.user ? NAV.map(([k, n]) => `<a href="#${k}" ${k === S.view || (k === 'partides' && S.view === 'partida') || (k === 'entrena' && ['joc', 'obertures', 'finals', 'formacio', 'linia', 'escola', 'repas'].includes(S.view)) || (k === 'progres' && S.view === 'setmana') ? 'aria-current="page"' : ''}>${ICON[k]}${n}</a>`).join('') : '';
  if (!S.user) return welcome();
  ({ avui, entrena, partides, partida, diagnostic, progres, configuracio, ...pantalles } as Record<string, () => void>)[S.view]();
}
function welcome() {
  app.innerHTML = `<section class="field" style="min-height:100vh"><div class="wrap two"><div class="stackv"><b class="marca gran">${LOGO}Gàmbit</b><h1>Entrena amb els errors de les teves partides</h1><p>Descarrego les partides acabades dels últims 3 mesos, les analitzo i et preparo un entrenament curt per a cada dia.</p>
  <form id="login" class="stackv"><label for="user">El teu usuari de Chess.com<input id="user" required maxlength="40" pattern="[A-Za-z0-9_\\-]+" autocomplete="off" autocapitalize="none" spellcheck="false"></label><div class="row"><button>Comença</button><button type="button" class="alt" data-a="demo">Prova-ho amb exemples</button></div></form>
  <p class="mut small">Només cal el nom públic, mai la contrasenya. Tot es desa en aquest navegador.</p><div class="row"><span class="small">Ja en tens una còpia?</span><label class="file" for="imp"><input id="imp" type="file" accept=".json"><span>Restaura-la</span></label></div><p id="impm" role="status"></p></div><div class="board" id="b"></div></div></section>`;
  board($('#b'), 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/2P2N2/PP1P1PPP/RNBQK2R w KQkq - 1 5', { side: 'white', last: 'g8f6' });
  $<HTMLInputElement>('#imp').onchange = async e => { const x = (e.target as HTMLInputElement).files?.[0]; if (x) restore(await x.text()); };
  $('#login').onsubmit = e => { e.preventDefault(); open($<HTMLInputElement>('#user').value.trim()); };
}
async function open(u: string) { if (!u || (u.toLowerCase() === DEMO)) u = DEMO; app.innerHTML = `<div class="carrega">${LOGO}<p>Carregant…</p></div>`; await load(u); go('avui'); if (!S.demo) { if (Date.now() - S.lastSync > 18e5) doSync(); else runAnalysis(); } }
function empty() {
  app.innerHTML = `<div class="wrap stackv"><h1>${S.syncing ? 'Estic baixant les teves partides' : S.games.length ? 'Estic buscant els teus errors' : 'Encara no hi ha partides'}</h1><p>${S.games.length ? 'Quan acabi la primera partida et podré proposar exercicis. Deixa la pàgina oberta.' : S.syncing ? 'Trigarà uns segons: demano els mesos d’un en un.' : 'Torna a sincronitzar o importa un fitxer PGN des de Configuració.'}</p>${S.syncing || S.games.length ? '' : '<div class="row"><button data-a="sync">Sincronitza</button><a class="btn alt" href="#configuracio">Importa un PGN</a></div>'}</div>`;
}
/** L'última partida, si és recent, ja està analitzada i encara no s'ha obert. */
const VISTA = () => 'entrenadora-ultima:' + S.user;
function ultima() {
  const g = S.games[0]; if (!g || g.id === S.plan?.review || !S.an.has(g.id) || Date.now() / 1000 - g.endTime > 2 * 86400 || store.get(VISTA()) === g.id) return '';
  const n = S.an.get(g.id)!.mistakes.filter(m => m.sev !== 'imprecisio').length;
  return `<button class="item plain say" data-g="${esc(g.id)}"><span><b>La teva última partida: ${RES[g.result].toLowerCase()} contra ${esc(g.opp)}</b><span class="mut">${n ? `${n} ${n === 1 ? 'moment' : 'moments'} per mirar, ara que la tens fresca.` : 'Cap error important. Mira’n les jugades bones.'}</span></span>${ICON.seg}</button>`;
}
function avui() {
  if (!S.an.size) return empty();
  const p = S.plan!, left = Math.max(0, p.target - p.done), next = cardsToday(1)[0], g = S.games.find(x => x.id === p.review), n = streak(S.days, dayStr());
  // Ordre: el repàs per escalfar, exercicis, aprendre, la partida pròpia, practicar i l'objectiu.
  const extra = (k: string) => p.extras.map((x, i) => ({ x, i })).filter(({ x }) => grup(x) === k).map(({ x, i }) => ({ on: x.done, act: `data-x="extra:${i}"`, t: EXTRA[x.type], sub: x.name, min: x.min ?? 5, head: x.type === 'escola' ? 'Ara, una lliçó de l’escola' : `Ara, ${EXTRA[x.type].toLowerCase()}`, go: x.type === 'repas' ? 'Comença el repàs' : x.type === 'escola' || x.type === 'llico' ? 'Comença la lliçó' : 'Comença la pràctica' }));
  const items = [...extra('repas'),
    { on: p.done >= p.target, act: `data-a="train" ${next ? '' : 'disabled'}`, t: 'Exercicis per als teus punts febles', sub: p.target ? `${Math.min(p.done, p.target)} de ${p.target} fets` : 'Avui no te’n toca cap', min: p.target, head: `Avui et ${left === 1 ? 'toca 1 exercici' : `toquen ${left} exercicis`}`, go: 'Comença' },
    ...(p.min === 30 ? extra('apren') : []),
    ...(g ? [{ on: p.reviewed, act: 'data-a="review"', t: `Repassa la partida contra ${g.opp}`, sub: `${RES[g.result]}, ${date(g.endTime)}: mira tots els moments clau.`, min: 5, head: 'Ara, repassa una partida', go: 'Repassa la partida' }] : []),
    ...(p.min === 30 ? [] : extra('apren')), ...extra('practica'),
    ...(p.min === 10 ? [] : [{ on: p.habitDone, act: `data-a="habit" aria-pressed="${p.habitDone}"`, t: 'Objectiu per a la pròxima partida', sub: p.resultat && p.habitDone ? p.resultat : `${p.habit} ${comprovable(p.objectiu) ? 'Quan l’acabis, ho comprovo jo.' : 'Marca-ho quan ho hagis fet.'}`, min: 2, head: 'Et queda posar-ho en pràctica', go: '' }])];
  const ara = items.find(x => !x.on), fetes = items.filter(x => x.on).length;
  app.innerHTML = `<section class="field"><div class="wrap two home"><div class="stackv"><h1>${p.complete || !ara ? 'Feina feta per avui' : ara.head}</h1>
  ${path(p.done, p.target)}<p>${weak[0] ? `Prioritat: ${esc(weak[0].title.charAt(0).toLowerCase() + weak[0].title.slice(1))}.` : S.an.size < MIN_GAMES ? `Em calen ${MIN_GAMES} partides analitzades per trobar els teus punts febles; de moment en tinc ${S.an.size}.` : 'Ara mateix cap punt feble destaca: avui, una mica de tot.'}</p>
  <div class="row">${!p.complete && ara?.go ? `<button ${ara.act}>${ara.go}</button>` : next ? '<button data-a="train">Fes més exercicis</button>' : ''}</div><p class="mut">${n ? `Ratxa: ${n} ${n === 1 ? 'dia' : 'dies'}` : 'Fes els exercicis i una activitat més, i començaràs una ratxa.'}${n && !p.complete ? S.days.includes(dayStr()) ? '. Avui ja compta; el que queda és extra.' : '. Avui comptarà amb els exercicis i una activitat més.' : ''}</p>${lastWeek(S.days, dayStr())}</div>${next ? '<div class="board" id="b"></div>' : ''}</div></section>
  <section class="wrap stackv">${ultima()}${weekRow()}<div><h2>Pla de ${p.min} minuts</h2><p class="mut small">${fetes} de ${items.length} activitats fetes</p></div><ul class="list panell pla">${items.map(x => `<li${x === ara && !p.complete ? ' class="ara"' : ''}><button class="item" ${x.act}><span class="tick ${x.on ? 'on' : ''}">${x.on ? '✓' : ''}</span><span><b>${esc(x.t)}</b><span class="mut">${esc(x.sub)}</span></span><span class="num">${x.min} min</span></button></li>`).join('')}</ul>${p.min === 10 ? `<p class="mut"><b>Quan juguis:</b> ${esc(p.habit)}</p>` : ''}${!S.demo && S.days.length >= 3 && (!S.saved || S.saved < addDays(dayStr(), -14)) ? `<div class="say"><p><b>${S.saved ? 'Fa dies que no deses cap còpia' : 'Encara no tens cap còpia'}.</b> El teu progrés només és en aquest dispositiu: si el perds, no el puc recuperar.</p><div class="row"><button class="alt" data-a="export">Desa una còpia</button></div></div>` : ''}</section>`;
  if (next) board($('#b'), next.fen, { side: next.color, last: next.prev });
}

const newSess = (list: Card[], puzzles = false): Sess | null => (list.length ? { list, i: 0, failed: false, solved: false, tries: 0, ok: 0, total: list.length, note: '', hint: 0, showed: false, step: 0, wait: false, puzzles, res: [] } : null);
export function startPuzzles() { S.focus = ''; S.sess = newSess(puzzles(10, weak[0]?.id), true); }
export function startCards(l: Card[]) { S.focus = ''; S.sess = newSess(l, true); }
function startSession(focus = '') {
  const w = weak.find(x => x.id === focus), left = Math.max(0, S.plan!.target - S.plan!.done), own = w ? session([...S.cards.values()].filter(w.match), dayStr(), 8, w.match) : [];
  S.focus = focus; S.sess = newSess(w ? [...own, ...puzzles(8 - own.length, w.id)] : cardsToday(left || 8));
}
/** Calcula si la combinació continua. Comença mentre la persona pensa i queda desat. */
const extending = new Map<string, Promise<void>>();
function prepare(c: Card): Promise<void> {
  if (c.steps) return Promise.resolve();
  if (!extending.has(c.id)) extending.set(c.id, (async () => {
    try { c.steps = await extend(c, (await getEngine()).urgent); const now = S.cards.get(c.id); if (now) { now.steps = c.steps; await S.db!.put('cards', [[c.id, now]]); } } catch { c.steps ??= []; }
    extending.delete(c.id);
  })());
  return extending.get(c.id)!;
}
function entrena() {
  header(); const s = S.sess; if (!s) return hub();
  if (s.i >= s.list.length) {
    app.innerHTML = `<section class="field"><div class="wrap stackv"><h1>${s.ok} de ${s.total} encertats a la primera</h1>${marks(s.res, s.total, -1)}<p>${s.ok === s.total ? 'Molt bé. ' : 'Els que has fallat els has repetit al final i tornaran demà. '}${s.puzzles ? `El teu nivell de problemes és ara ${S.level}.` : ''}</p><div class="row">${s.puzzles ? '<button data-x="problemes">Deu problemes més</button><button class="alt" data-x="hub">Torna a Entrena</button>' : '<button data-a="done">Continua el pla</button><button class="alt" data-a="more">Més exercicis</button>'}</div></div></section>`; return;
  }
  const c = s.list[s.i], g = S.games.find(x => x.id === c.gameId), end = s.solved || s.showed, mk = S.an.get(c.gameId)?.mistakes.find(m => m.ply === c.ply), pub = c.gameId === 'lichess';
  const { chess, last } = positionAt(c, s.step), sol = solutionsAt(c, s.step)[0], all = c.steps && s.showed ? c.steps.length : s.step, full = [c.solutions[0], ...(c.steps ?? []).slice(0, all).flatMap(x => [x.reply, x.solutions[0]])], w = new Chess(c.fen), sans = full.map(u => catalan(playUci(w, u)?.san ?? ''));
  const title = s.solved ? (s.failed ? 'Ara sí' : s.step ? 'Combinació completa' : 'Correcte') : `La solució era ${esc(sans.join(' '))}`;
  app.innerHTML = `<div class="wrap two top"><div class="board" id="b"></div><div class="stackv"><div>${marks(s.res, s.total, s.i)}<p class="mut num">${s.i >= s.total ? `Repetició ${s.i - s.total + 1} de ${s.list.length - s.total}` : `${pub ? 'Problema' : 'Exercici'} ${s.i + 1} de ${s.total}`}${pub ? ` · dificultat ${c.rate}` : ''}</p></div>${end ? '' : `<h1 style="font-size:calc(30px*var(--k))">${c.color === 'white' ? 'Juguen blanques' : 'Juguen negres'}</h1>`}
  <div id="say" class="say" aria-live="polite">${end ? `<div class="row" style="justify-content:space-between;flex-wrap:nowrap"><h3 class="${s.solved && !s.failed ? 'good' : ''}">${title}</h3><button data-a="next">Següent</button></div>${s.alt ? `<p>${esc(catalan(sanOf(c.fen, s.alt)))} també és bona. La principal era ${esc(sans[0])}.</p>` : s.solved && s.step && !pub ? `<p>${esc(sans.join(' '))}</p>` : ''}${mk ? panel(mk, c.gameId) : `<p>${c.played ? `A la partida vas jugar ${esc(catalan(sanOf(c.fen, c.played)))}. ` : ''}${esc(c.text)}</p>`}${pub ? `<p class="mut small">Solució: ${esc(c.line.map(catalan).join(' '))}. Problema de la base pública de Lichess.</p>` : ''}` : s.wait ? '<p><b class="good">Correcte.</b> Miro si la combinació continua…</p>' : `<p>${s.note || (pub ? 'Troba la millor jugada. Pot ser una combinació de diverses jugades.' : 'Troba la jugada bona. En aquesta posició et vas equivocar.')}</p>`}</div>
  ${end ? '<div class="row"><button class="alt" data-x="continua">Continua contra el motor</button></div>' : s.wait ? '' : `<div class="row"><button class="alt" data-a="hint" ${s.hint === 2 ? 'disabled' : ''}>${s.hint ? 'Quina peça?' : 'Pista'}</button><button class="alt" data-a="show">Mostra la solució</button></div>`}
  ${g ? `<p class="mut small">Partida contra ${esc(g.opp)}, ${date(g.endTime)}</p>` : ''}</div></div>`;
  if (end) { if (mk) wire(mk, c.color); const x = endPosition(); board($('#b'), x.fen, { side: c.color, last: x.last, mark: s.solved ? [x.last.slice(2, 4), true] : undefined }); if (matchMedia('(min-width:680px)').matches) $('[data-a=next]').focus(); }
  else if (s.wait) { const x = positionAt(c, s.step).chess; playUci(x, sol); board($('#b'), x.fen(), { side: c.color, last: sol }); }
  else { board($('#b'), chess.fen(), { side: c.color, last, mark: s.mark, play: u => attempt(c, u) }); if (s.hint === 2) cg!.setAutoShapes([{ orig: sol.slice(0, 2) as Key, brush: 'green' }]); prepare(c); }
}
/** Posició final de l'exercici, per ensenyar-la o continuar-la contra el motor. */
export function endPosition(): { fen: string; last: string; side: Game['color'] } {
  const s = S.sess!, c = s.list[s.i], k = s.showed ? c.steps?.length ?? 0 : s.step, x = positionAt(c, k).chess, last = s.alt ?? solutionsAt(c, k)[0]; playUci(x, last); return { fen: x.fen(), last, side: c.color };
}
export const sanOf = (fen: string, uci: string) => playUci(new Chess(fen), uci)?.san ?? uci;
async function attempt(c: Card, uci: string) {
  const s = S.sess!, i = s.i, k = s.step, fen = positionAt(c, k).chess.fen();
  if (!accepts(c, k, uci)) {
    s.note = `<b class="bad">${esc(catalan(sanOf(fen, uci)))} no és la millor.</b> ${!k && uci === c.played ? 'És la que vas jugar a la partida.' : 'Torna-ho a provar.'}`; if (!s.failed) grade(c, false); s.mark = [uci.slice(2, 4), false]; play('mal'); entrena();
    const note = s.note, why = await getEngine().then(e => refute(fen, uci, e.urgent)).catch(() => '');
    if (why && S.sess === s && s.i === i && s.note === note && S.view === 'entrena' && !s.solved && !s.showed) { s.note += ` ${esc(why)}`; $('#say').innerHTML = `<p>${s.note}</p>`; } return;
  }
  const main = uci === solutionsAt(c, k)[0]; s.hint = 0; s.mark = undefined;
  if (main && !c.steps) { s.wait = true; entrena(); await prepare(c); s.wait = false; if (S.sess !== s || s.i !== i || s.showed) return; }
  const nx = main ? c.steps![k] : undefined;
  if (nx) { const x = new Chess(fen); playUci(x, uci); s.note = `<b class="good">Molt bé.</b> El rival respon ${esc(catalan(playUci(x, nx.reply)!.san))}. Com continues?`; s.step++; }
  else { s.solved = true; play('be'); if (!main) s.alt = uci; if (!s.failed) grade(c, true); }
  if (S.view === 'entrena') entrena();
}
/** Només compta el primer intent. Si es falla, l'exercici torna al final de la sessió. */
function grade(c: Card, ok: boolean) {
  const s = S.sess!, again = s.i >= s.total, pub = c.gameId === 'lichess', known = S.cards.get(c.id); s.failed = !ok;
  if (pub && !again && !known) {
    S.level = adjust(S.level || startLevel(elo()), c.rate!, ok, S.solved++); S.seen.add(c.id.slice(8)); kv('nivell', S.level); kv('resolts', S.solved); kv('vistos', [...S.seen]);
  }
  if (known || !pub || !ok) { const up = review(known ?? c, ok, dayStr()); up.steps ??= c.steps; S.cards.set(c.id, up); S.db!.put('cards', [[c.id, up]]).catch(() => {}); }
  S.attempts.push({ date: dayStr(), card: c.id, ok }); kv('attempts', S.attempts);
  if (!ok && s.list.filter(x => x.id === c.id).length < 3) s.list.push(c);
  if (!again) { s.res[s.i] = ok; if (ok) s.ok++; if (S.plan!.date !== dayStr()) ensurePlan(); S.plan!.done++; planCheck(); }
}

let filter = 'tot';
function partides() {
  if (!S.games.length) return empty();
  const cl = [...new Set(S.games.map(g => g.timeClass))]; if (filter !== 'tot' && !cl.includes(filter)) filter = 'tot';
  const l = S.games.filter(g => filter === 'tot' || g.timeClass === filter), wait = S.games.filter(g => !S.an.has(g.id)).length;
  const mesos: [string, Game[]][] = []; for (const g of l.slice(0, S.shown)) { const n = new Date(g.endTime * 1000).toLocaleDateString('ca', { month: 'long', year: 'numeric' }), k = n.charAt(0).toUpperCase() + n.slice(1); if (mesos.at(-1)?.[0] === k) mesos.at(-1)![1].push(g); else mesos.push([k, [g]]); }
  app.innerHTML = `<div class="wrap stackv"><h1>Partides</h1><div class="row entre"><p class="mut">${S.games.length} partides, ${S.an.size} analitzades.</p>${S.demo ? '' : '<button class="link" data-a="sync">Busca’n de noves</button>'}</div>${cl.length > 1 ? `<div class="row tabs">${['tot', ...cl].map(k => `<button data-f="${k}" aria-pressed="${k === filter}">${k === 'tot' ? 'Totes' : esc(CLS[k] ?? k)}</button>`).join('')}</div>` : ''}
  ${mesos.map(([mes, gs]) => `<section class="grup"><h2>${mes}</h2><ul class="list panell">${gs.map(g => { const a = S.an.get(g.id), n = a?.mistakes.filter(m => m.sev === 'greu').length ?? 0; return `<li><button class="item" data-g="${esc(g.id)}"><span class="res ${g.result}" role="img" aria-label="${RES[g.result]}">${{ win: '1', loss: '0', draw: '½' }[g.result]}</span><span><b>${esc(g.opp)} <span class="elo">${g.oppRating}</span></b><span class="mut small">${esc(nom(g.opening) || 'Obertura desconeguda')}</span></span><span class="small dreta"><span class="mut">${date(g.endTime)}</span>${a ? (n ? `<b class="bad">${n} ${n === 1 ? 'greu' : 'greus'}</b>` : '<b class="good">Cap greu</b>') : S.bad.has(g.id) ? 'No llegible' : 'Pendent'}</span></button></li>`; }).join('')}</ul></section>`).join('')}
  <div class="row">${l.length > S.shown ? '<button class="alt" data-a="showmore">Mostra’n més</button>' : ''}${!S.demo && wait && !pending().length ? `<button data-a="analysemore">Analitza ${Math.min(BATCH, wait)} partides més</button>` : ''}</div></div>`;
}
function openGame(id: string, ply?: number) { if (S.view !== 'partida') from = ['avui', 'diagnostic'].includes(S.view) ? S.view : 'partides'; S.gameId = id; if (id === S.games[0]?.id && S.an.has(id)) store.set(VISTA(), id); const m = S.an.get(id)?.mistakes.filter(x => x.sev !== 'imprecisio') ?? []; S.at = ply ?? m[0]?.ply ?? 0; seen = new Set(); S.view = 'partida'; if (location.hash !== '#partida') location.hash = 'partida'; else render(); }
let seen = new Set<number>();
/** Com va anar la partida, des del punt de vista de la persona. Tocant-la es va a aquell moment. */
function graph(win: number[], key: Mistake[], rv: { ply: number }[]) {
  const n = win.length - 1; if (n < 2) return ''; const x = (i: number) => (i / n) * 100, dot = (p: number, c: string) => `<i class="${c}" style="left:${x(p + 1)}%;top:${100 - win[Math.min(n, p + 1)]}%"></i>`;
  return `<div id="graf" class="graf" role="img" aria-label="Gràfic de la partida: comences amb un ${Math.round(win[0])} % i acabes amb un ${Math.round(win[n])} %"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M0 100L${win.map((w, i) => `${x(i).toFixed(2)} ${(100 - w).toFixed(1)}`).join('L')}L100 100Z"/><line x1="0" x2="100" y1="50" y2="50"/></svg><u style="left:${x(Math.min(n, S.at))}%"></u>${key.map(m => dot(m.ply, 'k')).join('')}${rv.map(r => dot(r.ply, 'r')).join('')}</div><p class="mut small">${key.length ? ' <span class="bad">●</span> Errors teus &nbsp;' : ''}${rv.length ? ' <span class="good">●</span> Errors del rival' : ''}</p>`;
}
/** Què endur-se de la partida, quan ja s'ha recorregut. */
function resum(g: Game, h: Move[], key: Mistake[], rv: { ply: number; used: boolean | null }[]) {
  const n = key.filter(m => m.sev === 'greu').length, k = key.length - n, ord = [...key].sort((a, b) => b.loss - a.loss), pitjor = ord[0], tip = ord.map(m => detail(m).tip).find(Boolean), op = rv.filter(x => x.used !== null), ap = op.filter(x => x.used).length, num = (p: number) => `${(p >> 1) + 1}${p % 2 ? '…' : '.'}`;
  const plural = (x: number, a: string, b: string) => `${x} ${x === 1 ? a : b}`;
  return `<div class="say"><h3>Resum: ${RES[g.result].toLowerCase()} contra ${esc(g.opp)}</h3><ul class="why"><li>${key.length ? `Has fet ${[n && plural(n, 'error greu', 'errors greus'), k && plural(k, n ? 'error més petit' : 'error', n ? 'errors més petits' : 'errors')].filter(Boolean).join(' i ')}.` : 'No has fet cap error important. Molt bé!'}</li>${op.length ? `<li>El rival t’ha donat ${plural(op.length, 'oportunitat', 'oportunitats')} i ${ap ? `n’has aprofitat ${ap}` : 'no n’has aprofitat cap'}.</li>` : ''}</ul>${pitjor ? `<p><b>El moment que més t’ha costat:</b> ${num(pitjor.ply)} ${esc(catalan(h[pitjor.ply].san))}. ${esc(detail(pitjor).lead)}</p>${tip ? `<p class="consell"><b>Emporta’t això:</b> ${esc(tip)}</p>` : ''}<div><button class="alt" data-ply="${pitjor.ply}">Torna-hi</button></div>` : ''}</div>`;
}
let vista = '';
function partida() {
  const g = S.games.find(x => x.id === S.gameId); if (!g) return go('partides');
  const c = new Chess(); try { c.loadPgn(g.pgn); } catch { app.innerHTML = '<p class="wrap">No puc llegir aquesta partida.</p>'; return; }
  const h = c.history({ verbose: true }), a = S.an.get(g.id), ms = a?.mistakes ?? [], key = ms.filter(m => m.sev !== 'imprecisio');
  S.at = Math.max(0, Math.min(h.length, S.at)); const m: Mistake | undefined = ms.find(x => x.ply === S.at), fen = S.at < h.length ? h[S.at].before : h.at(-1)?.after ?? c.fen();
  if (m) seen.add(m.ply);
  if (key.length && key.every(x => seen.has(x.ply)) && S.plan!.review === g.id && !S.plan!.reviewed) {
    S.plan!.reviewed = true; const k = 'entrenadora-repassades:' + S.user; store.set(k, JSON.stringify([...JSON.parse(store.get(k) ?? '[]'), g.id].slice(-300))); planCheck();
  }
  const w = a ? a.win[Math.min(S.at, a.win.length - 1)] : 50, me = Math.round(g.color === 'white' ? w : 100 - w), num = (p: number) => `${(p >> 1) + 1}${p % 2 ? '…' : '.'}`, last = key.length > 0 && m === key.at(-1), nx = key.find(x => x.ply > S.at);
  const rv = a ? rivalErrors(a.win, g.color === 'white') : [], re = rv.find(x => x.ply === S.at), gd = a?.good?.find(x => x.ply === S.at), auto = !m && (re || gd), show = !m && S.at < h.length && (auto || asked === `${g.id}:${S.at}`);
  app.innerHTML = `<div class="wrap two top"><div class="fix"><div class="board" id="b"></div><div class="barra"><button class="alt" data-s="-1" ${S.at ? '' : 'disabled'} aria-label="Jugada anterior">${ICON.ant}</button><span class="num" id="ara"><b>${S.at < h.length ? `${num(S.at)} ${esc(catalan(h[S.at].san))}` : 'Final'}</b>${a ? `<span>${me} %</span>` : ''}</span><button class="alt" data-s="1" ${S.at < h.length ? '' : 'disabled'} aria-label="Jugada següent">${ICON.seg}</button>${nx && !(S.plan?.review === g.id && S.plan.reviewed) ? `<button data-ply="${nx.ply}">Moment següent</button>` : S.plan?.review === g.id && (last || S.plan.reviewed) ? '<a class="btn" href="#avui">Continua el pla</a>' : a && S.at < h.length ? `<button data-ply="${h.length}">Resum</button>` : ''}</div></div>
  <div class="stackv">
  ${m ? `<div class="say"><h3 class="${m.sev === 'greu' ? 'bad' : ''}">${{ greu: 'Error greu', error: 'Error', imprecisio: 'Imprecisió' }[m.sev]}: ${num(m.ply)} ${esc(catalan(h[m.ply].san))}</h3>${panel(m, g.id)}<p class="mut small">${m.spent !== undefined ? `Hi vas pensar ${Math.round(m.spent)} s. ` : ''}Fletxa vermella: la teva jugada. Verda: la millor.</p></div>` : S.at >= h.length ? (a ? resum(g, h, key, rv) : '') : show ? `<div class="say"><h3 class="${gd ? 'good' : ''}">${gd ? 'Jugada bona' : re ? 'Error del rival' : h[S.at].color === (g.color === 'white' ? 'w' : 'b') ? 'La teva jugada' : 'Jugada del rival'}: ${num(S.at)} ${esc(catalan(h[S.at].san))}</h3><div id="com" class="stackv" style="gap:8px" aria-live="polite"></div></div>` : '<div><button class="alt" data-a="explain">Explica aquesta jugada</button></div>'}
  ${a ? `<div><p class="small">La teva probabilitat de guanyar: <b class="num">${me} %</b></p>${graph(a.win.map(x => (g.color === 'white' ? x : 100 - x)), key, rv)}</div>` : '<p>Aquesta partida encara no està analitzada.</p>'}
  ${key.length ? `<h3>Els teus errors</h3><div class="moments" role="group" aria-label="Moments clau">${key.map(x => `<button data-ply="${x.ply}" aria-pressed="${x === m}">${num(x.ply)} ${esc(catalan(h[x.ply].san))}</button>`).join('')}</div>` : a ? '<p>No hi has fet cap error important.</p>' : ''}
  ${rv.length ? `<h3>Errors del rival</h3><div class="moments">${rv.map(x => chip(h, x.ply, x.used === null ? '' : x.used ? ' · aprofitat' : ' · escapat')).join('')}</div>` : ''}${a ? '<div id="good" class="stackv"></div>' : ''}
  <div><h1 style="font-size:calc(26px*var(--k))">Contra ${esc(g.opp)}</h1><p class="mut">${RES[g.result]} amb ${g.color === 'white' ? 'blanques' : 'negres'} · ${esc(nom(g.opening))} · ${date(g.endTime)}</p></div>
  <div class="row">${g.url ? `<a class="btn alt" target="_blank" rel="noopener" href="${esc(g.url)}">Obre-la a Chess.com</a>` : ''}${S.at < h.length || !new Chess(fen).isGameOver() ? `<button class="alt" data-x="desde:${esc(fen)}|${g.color}">Juga des d’aquí</button>` : ''}</div>
  </div></div>`;
  // En canviar de jugada, el text torna a començar per dalt sense que el tauler es mogui.
  const lloc = `${g.id}:${S.at}`, fix = $('.fix'); if (vista !== lloc) { const y = fix.parentElement!.getBoundingClientRect().top + scrollY - $('#top').offsetHeight; if (vista.startsWith(`${g.id}:`) && scrollY > y) scrollTo(0, Math.max(0, y)); vista = lloc; }
  board($('#b'), fen, { side: g.color, last: h[S.at - 1]?.lan, arrows: m ? [[m.played, 'red'], [m.best, 'green']] : show ? [[h[S.at].lan, gd ? 'green' : 'blue']] : [] }); if (m) wire(m, g.color); else if (show) loadComment(g, h, S.at);
  lliscar($('#b'), d => { if (V.i >= 0 && document.querySelector('#vm')) { V.i += d; drawVar(); } else if (S.at + d >= 0 && S.at + d <= h.length) { S.at += d; render(); } });
  const gf = document.querySelector<HTMLElement>('#graf'); if (gf) gf.onclick = e => { const r = gf.getBoundingClientRect(), n = a!.win.length - 1; let p = Math.round(((e.clientX - r.left) / r.width) * n); const near = [...key, ...rv].map(z => z.ply).sort((u, v) => Math.abs(u + 1 - p) - Math.abs(v + 1 - p))[0]; if (near !== undefined && (Math.abs(near + 1 - p) / n) * r.width < 14) p = near; S.at = p; render(); };
  if (a) { goodChips(g, h); findGood(g, h); }
}
function tendencia(w: Weakness) {
  const e = evo.l.find(x => x.id === w.id), n = fets(w); if (!e && !n) return '';
  return `<p class="mut small">${e ? `${FLETXA[e.canvi]}: abans ${num1(e.abans)} per partida, ara ${num1(e.ara)}. ` : ''}${n ? `Hi has fet ${n} ${n === 1 ? 'exercici' : 'exercicis'} l’últim mes.` : ''}</p>`;
}
function diagnostic() {
  if (!S.an.size) return empty();
  const top = weak.slice(0, 3), max = top[0]?.cost || 1, ms = mostra(S.games, S.an);
  app.innerHTML = `<div class="wrap stackv"><h1>${top.length ? 'Què et fa perdre més' : 'Encara no hi ha prou dades'}</h1><p class="mut">${top.length ? `Miro les teves últimes ${ms.games.length} partides${ms.ritme ? ` ${ms.ritme === 'bullet' || ms.ritme === 'blitz' ? 'de ' : ''}${ms.ritme}` : ''}, perquè el diagnòstic parli de com jugues ara. La barra compara quant et costa cada cosa.` : S.an.size < MIN_GAMES ? `Calen almenys ${MIN_GAMES} partides analitzades; en tinc ${S.an.size}.` : `En ${S.an.size} partides no hi ha cap patró prou repetit. És millor no treure’n conclusions.`}</p>
  <div>${top.map((w, i) => `${i ? `<details class="weak"><summary><h2>${esc(w.title)}</h2>${ICON.seg}</summary>` : `<section class="weak"><h2>${esc(w.title)}</h2>`}<div class="bar"><i style="width:${(w.cost / max) * 100}%"></i></div><p><span class="segur ${w.clar ? 'si' : ''}">${w.clar ? 'Patró clar' : 'Possible, encara per confirmar'}</span></p><p>${esc(w.stat)}</p>${tendencia(w)}<p><b>Què fer-hi:</b> ${esc(w.advice)}</p><div class="row"><button class="${i ? 'alt' : ''}" data-w="${esc(w.id)}">Entrena-ho</button></div><ul class="list panell">${w.refs.map(r => `<li><button class="item plain" data-g="${esc(r.game)}" ${r.ply !== undefined ? `data-ply="${r.ply}"` : ''}><span>${esc(S.games.find(g => g.id === r.game)?.opp)}${r.ply !== undefined ? `<span class="mut small">Jugada ${(r.ply >> 1) + 1}</span>` : ''}</span>${ICON.seg}</button></li>`).join('')}</ul>${i ? '</details>' : '</section>'}`).join('')}</div>
  ${reasonsBlock()}<h2>Obertures</h2><ul class="list panell"><li><button class="item plain" data-x="llicons"><span><b>Les teves obertures</b><span class="mut">Resultats, on et desvies i lliçons</span></span>${ICON.seg}</button></li></ul></div>`;
}
interface Pt { x: string; y: number }
function chart(id: string, title: string, pts: Pt[], fmt: (n: number) => string, zero = false) {
  const el = $('#' + id); if (pts.length < 2) { el.innerHTML = `<h2>${title}</h2><p class="mut">Falten dades: calen almenys dos punts.</p>`; return; }
  el.innerHTML = `<h2>${title}</h2><p class="tip"></p><svg class="ch" role="img" aria-label="${title}: de ${fmt(pts[0].y)} a ${fmt(pts.at(-1)!.y)}"></svg><details><summary>Mostra les dades</summary><div class="scroll" style="max-height:260px"><table><tbody>${pts.map(p => `<tr><td>${esc(p.x)}</td><td class="num">${fmt(p.y)}</td></tr>`).join('')}</tbody></table></div></details>`;
  const svg = el.querySelector('svg')!, tip = $('.tip', el), ys = pts.map(p => p.y); let lo = zero ? 0 : Math.min(...ys), hi = Math.max(...ys); if (hi === lo) hi = lo + 1; const pad = zero ? 0 : (hi - lo) * 0.1; lo -= pad; hi += (hi - lo) * 0.08;
  const say = (i: number) => (tip.innerHTML = `<b class="num">${fmt(pts[i].y)}</b> <span class="mut">${esc(pts[i].x)}</span>`);
  const draw = () => {
    const W = svg.clientWidth || 340, H = 210, L = 46 * (SCALE[S.prefs.size] ?? 1), X = (i: number) => L + (i / (pts.length - 1)) * (W - L - 10), Y = (v: number) => 10 + (1 - (v - lo) / (hi - lo)) * (H - 40), t = [0, 0.5, 1].map(f => lo + (hi - lo) * 0.92 * f);
    svg.innerHTML = t.map(v => `<line x1="${L}" x2="${W}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/><text x="0" y="${Y(v) + 4}">${fmt(v)}</text>`).join('') + `<path d="M${pts.map((p, i) => `${X(i).toFixed(1)} ${Y(p.y).toFixed(1)}`).join('L')}" fill="none" stroke="var(--act)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>${zero ? `<path class="sota" d="M${X(0)} ${H - 30}L${pts.map((p, i) => `${X(i).toFixed(1)} ${Y(p.y).toFixed(1)}`).join('L')}L${X(pts.length - 1)} ${H - 30}Z"/>` : ''}<text x="${L}" y="${H - 6}">${esc(pts[0].x)}</text><text x="${W - 4}" y="${H - 6}" text-anchor="end">${esc(pts.at(-1)!.x)}</text><line class="cross" y1="10" y2="${H - 30}" stroke="var(--mut)" visibility="hidden"/><circle r="5" cx="${X(pts.length - 1)}" cy="${Y(ys.at(-1)!)}" fill="var(--act)" stroke="var(--bg)" stroke-width="2"/>`;
    const mv = (i: number, on: boolean) => { const l = svg.querySelector('.cross')!, c = svg.querySelector('circle')!; l.setAttribute('visibility', on ? 'visible' : 'hidden'); l.setAttribute('x1', `${X(i)}`); l.setAttribute('x2', `${X(i)}`); c.setAttribute('cx', `${X(i)}`); c.setAttribute('cy', `${Y(pts[i].y)}`); say(i); };
    svg.onpointermove = svg.onpointerdown = e => { const i = Math.round(((e.clientX - svg.getBoundingClientRect().left - L) / (W - L - 10)) * (pts.length - 1)); mv(Math.max(0, Math.min(pts.length - 1, i)), true); };
    svg.onpointerleave = () => mv(pts.length - 1, false);
  };
  say(pts.length - 1); draw(); new ResizeObserver(draw).observe(svg);
}
function progres() {
  const t = dayStr(), tries = firstTries(S.attempts), wk = tries.filter(a => a.date > addDays(t, -7)), cl = [...new Set(S.games.filter(g => g.rating).map(g => g.timeClass))], old = [...S.games].reverse();
  if (!cl.includes(S.cls)) S.cls = cl.sort((a, b) => old.filter(g => g.timeClass === b).length - old.filter(g => g.timeClass === a).length)[0] ?? '';
  app.innerHTML = `<section class="field"><div class="wrap stackv"><h1>Progrés</h1><div class="kpis"><div><b class="num">${streak(S.days, t)}</b>${streak(S.days, t) === 1 ? 'dia' : 'dies'} de ratxa</div><div><b class="num">${wk.length ? Math.round((wk.filter(a => a.ok).length / wk.length) * 100) + ' %' : '–'}</b>encert en 7 dies</div><div><b class="num">${[...S.cards.values()].filter(c => c.box >= 3).length}</b>exercicis consolidats</div></div><div class="row"><a class="btn alt" href="#setmana">Resum setmanal</a></div></div></section>
  <div class="wrap stackv progres">${millora()}<div class="stackv">${cl.length < 2 ? '' : `<div class="row tabs">${cl.map(k => `<button data-c="${esc(k)}" aria-pressed="${k === S.cls}">${esc(CLS[k] ?? k)}</button>`).join('')}</div>`}<section id="elo" class="say graella"></section></div><section id="err" class="say graella"></section><section id="acc" class="say graella"></section><section class="grup"><h2>El teu entrenament</h2><ul class="list panell">${([['Finals superats', Object.keys(S.finals).length, FINALS.length], ['Lliçons de l’escola', LLICONS.filter(l => S.school[`l:${l.id}`]).length, LLICONS.length], ['Obertures començades', Object.keys(S.courses).length, CURSOS.length]] as const).map(([t, n, m]) => `<li class="dada"><span>${t}</span><b class="num">${n} de ${m}</b><span class="bar"><i style="width:${(n / m) * 100}%"></i></span></li>`).join('')}<li class="dada"><span>Nivell de problemes</span><b class="num">${S.level || 'Encara no n’has fet cap'}</b></li></ul></section></div>`;
  chart('elo', `Elo en ${(CLS[S.cls] ?? '').toLowerCase()}`, old.filter(g => g.timeClass === S.cls && g.rating).map(g => ({ x: date(g.endTime), y: g.rating })), n => String(Math.round(n)));
  const an = old.filter(g => S.an.has(g.id) && g.timeClass === S.cls), gr = an.map(g => S.an.get(g.id)!.mistakes.filter(m => m.sev === 'greu').length);
  chart('err', `Errors greus per partida en ${(CLS[S.cls] ?? '').toLowerCase()}, mitjana de 5`, an.slice(4).map((g, i) => ({ x: date(g.endTime), y: gr.slice(i, i + 5).reduce((s, x) => s + x, 0) / 5 })), n => dec(n), true);
  const by = new Map<string, Attempt[]>(); tries.forEach(a => by.set(a.date, [...(by.get(a.date) ?? []), a]));
  chart('acc', 'Encert als exercicis per dia', [...by].map(([d, x]) => ({ x: new Date(d + 'T12:00').toLocaleDateString('ca', { day: 'numeric', month: 'short' }), y: (x.filter(a => a.ok).length / x.length) * 100 })), n => `${Math.round(n)} %`, true);
}
function configuracio() {
  app.innerHTML = `<div class="wrap stackv ajustos"><h1>Configuració</h1>
  <section class="stackv"><h2>${S.demo ? 'Estàs veient l’exemple' : esc(S.user)}</h2><p class="mut">${S.demo ? 'El que facis aquí no es barreja amb les teves dades.' : S.lastSync ? `Última sincronització: ${new Date(S.lastSync).toLocaleString('ca', { dateStyle: 'medium', timeStyle: 'short' })}` : 'Encara no s’ha sincronitzat.'}</p><div class="row">${S.demo ? '' : '<button data-a="sync">Sincronitza ara</button>'}<button class="${S.demo ? '' : 'alt'}" data-a="leave">Canvia d’usuari</button></div></section>
  <section class="stackv"><h2>Pla diari</h2><div class="row tabs">${(['curt', 'complet', 'llarg'] as const).map(k => `<button data-x="pla:${k}" aria-pressed="${S.prefs.plan === k}">${MINUTS[k]} minuts</button>`).join('')}</div><p class="mut small">${EXPLICA[S.prefs.plan]}${S.plan?.complete ? ' El pla d’avui ja està fet: si canvies, es notarà demà.' : ''}</p></section>
  <section class="stackv"><h2>Aspecte</h2><h3>Mode</h3><div class="row tabs">${(Object.keys(TEMES) as Tema[]).map(k => `<button data-x="tema:${k}" aria-pressed="${(S.prefs.theme ?? 'auto') === k}">${TEMES[k]}</button>`).join('')}</div>
  <h3>Mida de la lletra</h3><div class="row tabs">${([['normal', 'Normal'], ['gran', 'Gran'], ['molt-gran', 'Molt gran']] as const).map(([k, n]) => `<button data-x="lletra:${k}" aria-pressed="${S.prefs.size === k}">${n}</button>`).join('')}</div>
  <h3>Color del tauler</h3><div class="boards">${(Object.keys(TAULERS) as Tauler[]).map(k => `<button data-x="tauler:${k}" aria-pressed="${(S.prefs.board ?? 'granat') === k}"><span data-board="${k}"></span>${TAULERS[k]}</button>`).join('')}</div>
  <h3>Sons de les jugades</h3><div class="row tabs"><button data-x="so:no" aria-pressed="${!S.prefs.sound}">Sense so</button><button data-x="so:si" aria-pressed="${!!S.prefs.sound}">Amb so</button></div></section>
  ${S.demo ? '' : `<section class="stackv"><h2>Importa partides en PGN</h2><p>Si la sincronització falla, descarrega les partides des del teu arxiu de Chess.com i obre aquí el fitxer.</p><label class="file" for="pgnf"><input id="pgnf" type="file" accept=".pgn,.txt"><span>Tria un fitxer PGN</span></label><label for="pgnt">O enganxa el text<textarea id="pgnt" rows="4"></textarea></label><div><button class="alt" data-a="pgn">Importa el text</button></div><p id="pgnm" role="status"></p></section>`}
  <section class="stackv"><h2>Còpia de seguretat</h2><p class="mut small">Les dades només són en aquest navegador. Fes-ne una còpia per passar-les a un altre dispositiu.</p><div class="row"><button data-a="export">Desa una còpia</button><label class="file" for="imp"><input id="imp" type="file" accept=".json"><span>Restaura una còpia</span></label></div><p id="impm" role="status"></p></section>
  <p class="mut small">Programari lliure (GPL-3.0). Anàlisi amb Stockfish 19. Problemes de la base pública de Lichess (CC0). No està afiliada a Chess.com. Només analitza partides acabades.</p></div>`;
  const f = document.querySelector<HTMLInputElement>('#pgnf'); if (f) f.onchange = async () => f.files?.[0] && importPgn(await f.files[0].text());
  $<HTMLInputElement>('#imp').onchange = async e => { const x = (e.target as HTMLInputElement).files?.[0]; if (x) restore(await x.text()); };
}
async function importPgn(t: string) {
  const g = fromPgn(t, S.user), n = await addGames(g);
  $('#pgnm').textContent = g.length ? `${n} ${n === 1 ? 'partida afegida' : 'partides afegides'}${g.length > n ? `; ${g.length - n} ja hi ${g.length - n === 1 ? 'era' : 'eren'}` : ''}.` : `No hi he trobat cap partida acabada de ${S.user}.`; refresh(); runAnalysis();
}
async function backup() {
  const d: Record<string, unknown> = { app: 'entrenadora-escacs', version: 1, user: S.user };
  for (const s of STORES) d[s] = await S.db!.all(s);
  const f = new File([JSON.stringify(d)], `gambit-${S.user}-${dayStr()}.json`, { type: 'application/json' });
  // Al mòbil, el menú de compartir permet desar-la a Fitxers; des de la pantalla d'inici, la descàrrega normal pot no funcionar.
  let fet = false;
  if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); fet = true; } catch (e) { if ((e as Error).name === 'AbortError') return; } }
  if (!fet) { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
  S.saved = dayStr(); kv('copia', S.saved);
}
async function restore(t: string) {
  try {
    const d = JSON.parse(t); if (d.app !== 'entrenadora-escacs' || typeof d.user !== 'string' || STORES.some(s => !Array.isArray(d[s]))) throw 0;
    await load(d.user); for (const s of STORES) await S.db!.put(s, d[s]); await load(d.user); S.msg = 'Còpia restaurada.'; go('avui'); runAnalysis();
  } catch { const m = document.querySelector('#impm'); if (m) m.textContent = 'Aquest fitxer no és una còpia vàlida.'; }
}

/* ---------- Accions ---------- */
export function go(v: string) { S.view = v; if (location.hash.slice(1) !== v) location.hash = v; else { render(); scrollTo(0, 0); } }
export const ACT: Record<string, () => void> = {
  demo: () => open(DEMO), sync: () => { doSync(); render(true); }, clear: () => { S.msg = ''; status(); },
  pause: () => { S.paused = true; status(); }, resume: () => { S.paused = false; S.msg = ''; runAnalysis(); },
  leave: () => { epoch++; S.user = ''; S.running = S.syncing = false; store.set('entrenadora-usuari', null); go('avui'); },
  train: () => { startSession(); go('entrena'); }, more: () => { startSession(S.focus); render(); }, done: () => { S.sess = null; S.focus = ''; go('avui'); },
  next: () => { const s = S.sess!; Object.assign(s, { i: s.i + 1, failed: false, solved: false, note: '', hint: 0, showed: false, step: 0, alt: undefined, wait: false, mark: undefined }); render(); scrollTo(0, 0); },
  hint: () => { const s = S.sess!, c = s.list[s.i]; if (s.hint) { s.hint = 2; s.note = 'Mira la peça marcada.'; } else { s.hint = 1; s.note = clue(positionAt(c, s.step).chess.fen(), solutionsAt(c, s.step)[0]); } render(); },
  show: () => { const s = S.sess!; s.showed = true; if (!s.failed) grade(s.list[s.i], false); render(); },
  back: goBack, reload: () => location.reload(),
  explain: () => { asked = `${S.gameId}:${S.at}`; render(); },
  review: () => S.plan?.review && openGame(S.plan.review), habit: () => { S.plan!.habitDone = !S.plan!.habitDone; planCheck(); render(); },
  showmore: () => { S.shown += 40; render(); }, analysemore: () => { const w = S.games.filter(g => S.an.has(g.id)).length; S.limit = Math.max(S.limit, w) + BATCH; kv('limit', S.limit); runAnalysis(); render(); },
  pgn: () => importPgn($<HTMLTextAreaElement>('#pgnt').value), export: backup,
};
function pref(p: Partial<Prefs>) { Object.assign(S.prefs, p); kv('prefs', S.prefs); applySize(); render(); }
/** Accions amb argument: data-x="nom:argument". */
export const X: Record<string, (arg: string) => void> = {
  lletra: k => { S.prefs.size = k as Prefs['size']; kv('prefs', S.prefs); applySize(); render(); }, pla: k => { switchPlan(k as Prefs['plan']); render(); },
  tema: k => pref({ theme: k as Tema }), tauler: k => pref({ board: k as Tauler }), so: k => pref({ sound: k === 'si' }),
  hub: () => { S.sess = null; go('entrena'); }, problemes: () => { startPuzzles(); go('entrena'); },
  continua: () => { const p = endPosition(); if (new Chess(p.fen).isGameOver()) { S.sess!.note = ''; ACT.next(); } else startGame({ fen: p.fen, side: p.side, back: 'entrena' }); },
  desde: a => { const [fen, side] = a.split('|'); startGame({ fen, side: side as Game['color'], back: 'partida' }); },
};
document.addEventListener('click', e => {
  const b = (e.target as HTMLElement).closest<HTMLElement>('button'); if (!b) return; const d = b.dataset;
  if (d.x) { const i = d.x.indexOf(':'); X[i < 0 ? d.x : d.x.slice(0, i)]?.(i < 0 ? '' : d.x.slice(i + 1)); }
  else if (d.r) { const [k, id] = d.r.split(/\|(.*)/s); if (S.reasons[id] === k) delete S.reasons[id]; else S.reasons[id] = k as Reason; kv('motius', S.reasons); document.querySelectorAll<HTMLElement>('[data-r]').forEach(x => x.setAttribute('aria-pressed', String(S.reasons[id] === x.dataset.r!.split('|')[0]))); }
  else if (d.a) ACT[d.a]?.(); else if (d.g) openGame(d.g, d.ply ? +d.ply : undefined); else if (d.w) { startSession(d.w); go('entrena'); }
  else if (d.v) { V.which = d.v as 'bad' | 'good'; V.i = 0; drawVar(); } else if (d.vs) { V.i += +d.vs; drawVar(); }
  else if (d.ply) { S.at = +d.ply; render(); } else if (d.s) { S.at += +d.s; render(); } else if (d.f) { filter = d.f; S.shown = 40; render(); } else if (d.c) { S.cls = d.c; render(); }
});
document.addEventListener('keydown', e => { if (S.view === 'partida' && S.user && /^Arrow(Left|Right)$/.test(e.key)) { S.at += e.key === 'ArrowLeft' ? -1 : 1; render(); } });
const route = () => { const h = location.hash.slice(1); S.view = [...NAV.map(x => x[0]), 'configuracio', 'partida', ...Object.keys(pantalles)].includes(h) ? h : 'avui'; if (!['entrena', 'joc'].includes(S.view)) { S.sess = null; S.focus = ''; } if (S.user) { ensurePlan(); render(); scrollTo(0, 0); app.classList.remove('entra'); void app.offsetWidth; app.classList.add('entra'); } else render(); };
addEventListener('hashchange', route);
document.addEventListener('visibilitychange', () => { if (!document.hidden && S.user && S.plan?.date !== dayStr()) { ensurePlan(); render(true); } });
// Després de jugar, la partida nova ha d'aparèixer sola en tornar aquí. Mai més d'una consulta cada deu minuts.
document.addEventListener('visibilitychange', () => { if (!document.hidden && S.user && !S.demo && !S.syncing && Date.now() - Math.max(S.lastSync || 0, provat) > 6e5) doSync(true); });
offline(); watchVersion(() => { S.update = true; status(); });
(async () => { const u = store.get('entrenadora-usuari'); if (u) { const v = location.hash.slice(1); await open(u); if (v && !['partida', 'avui', 'joc'].includes(v)) go(v); } else route(); })();
