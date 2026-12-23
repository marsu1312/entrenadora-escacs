import '@fontsource-variable/familjen-grotesk';
import 'chessground/assets/chessground.base.css';
import 'chessground/assets/chessground.cburnett.css';
import './style.css';
import { Chess, type Square } from 'chess.js';
import { Chessground } from 'chessground';
import type { Api } from 'chessground/api';
import type { Key } from 'chessground/types';
import { analyse, catalan, dayStr, addDays, diagnose, fromPgn, makeCards, MIN_GAMES, openings, playUci, review, session, streak, type Weakness } from './core.ts';
import { DB, STORES } from './db.ts';
import { detail, lines, threats } from './explica.ts';
import { sync } from './api.ts';
import type { Analysis, Attempt, Card, DayPlan, Game, Mistake } from './types.ts';
import type { Engine } from './engine.ts';

const $ = <T extends HTMLElement = HTMLElement>(s: string, r: ParentNode = document) => r.querySelector<T>(s)!;
const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const DEMO = 'exemple', BATCH = 30, app = $('#app');
const store = { get(k: string) { try { return localStorage.getItem(k); } catch { return null; } }, set(k: string, v: string | null) { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* sense emmagatzematge */ } } };
const dec = (n: number, d = 1) => n.toFixed(d).replace('.', ',');
const date = (t: number) => new Date(t * 1000).toLocaleDateString('ca', { day: 'numeric', month: 'short' });
const CLS: Record<string, string> = { bullet: 'Bullet', blitz: 'Blitz', rapid: 'Ràpides', daily: 'Diàries' };
const RES = { win: 'Victòria', loss: 'Derrota', draw: 'Taules' };

const S = {
  user: '', demo: false, db: null as DB | null, games: [] as Game[], an: new Map<string, Analysis>(), cards: new Map<string, Card>(), attempts: [] as Attempt[],
  plan: null as DayPlan | null, days: [] as string[], months: [] as string[], limit: BATCH, lastSync: 0, bad: new Set<string>(),
  syncing: false, paused: false, running: false, msg: '', progress: '', view: 'avui', gameId: '', at: 0, focus: '', sess: null as Sess | null, cls: '', shown: 40,
};
interface Sess { list: Card[]; i: number; failed: boolean; solved: boolean; tries: number; ok: number; total: number; note: string; hint: boolean; showed: boolean }
let weak: Weakness[] = [], cg: Api | null = null, epoch = 0;
const kv = (k: string, v: unknown) => S.db!.put('kv', [[k, v]]).catch(() => { S.msg = 'No s’han pogut desar les dades en aquest navegador. Fes una còpia des de Configuració.'; status(); });

/* ---------- Dades ---------- */
async function load(user: string) {
  epoch++; S.db?.close(); const db = await DB.open(user), demo = user === DEMO;
  Object.assign(S, { user, demo, db, games: [], an: new Map(), cards: new Map(), attempts: [], plan: null, days: [], months: [], limit: BATCH, lastSync: 0, bad: new Set(), msg: '', progress: '', sess: null, focus: '', cls: '', syncing: false, running: false, paused: false, shown: 40 });
  S.games = (await db.all<Game>('games')).map(x => x[1]); (await db.all<Analysis>('analyses')).forEach(([k, v]) => S.an.set(k, v)); (await db.all<Card>('cards')).forEach(([k, v]) => S.cards.set(k, v));
  const m = new Map(await db.all<any>('kv'));
  S.attempts = m.get('attempts') ?? []; S.plan = m.get('plan') ?? null; S.days = m.get('days') ?? []; S.months = m.get('months') ?? []; S.limit = m.get('limit') ?? BATCH; S.lastSync = m.get('lastSync') ?? 0;
  if (demo && !S.games.length) {
    const d = (await import('./demo.json')).default as unknown as { games: Game[]; analyses: Analysis[]; cards: Card[] }, now = Date.now() / 1000;
    await addGames(d.games.map(g => ({ ...g, endTime: now + g.endTime })));
    d.analyses.forEach(a => S.an.set(a.id, a)); await db.put('analyses', d.analyses.map(a => [a.id, a])); await addCards(d.cards);
  }
  sortGames(); refresh(); store.set('entrenadora-usuari', user);
  if (!db.persistent) S.msg = 'Aquest navegador no permet desar dades: el progrés es perdrà en tancar la pàgina.';
}
const sortGames = () => S.games.sort((a, b) => b.endTime - a.endTime);
async function addGames(g: Game[]) {
  const have = new Set(S.games.flatMap(x => [x.id, x.url || x.id])), add = g.filter(x => !have.has(x.id) && !(x.url && have.has(x.url)));
  S.games.push(...add); sortGames(); await S.db!.put('games', add.map(x => [x.id, x])); return add.length;
}
async function addCards(c: Card[]) { const add = c.filter(x => !S.cards.has(x.id)); add.forEach(x => S.cards.set(x.id, x)); await S.db!.put('cards', add.map(x => [x.id, x])); }
function refresh() { weak = diagnose(S.games, S.an); ensurePlan(); }
const cardsToday = (n: number) => session([...S.cards.values()], dayStr(), n, weak[0]?.match);
function ensurePlan() {
  const t = dayStr();
  if (S.plan?.date === t && (S.plan.target || S.plan.done || S.plan.complete)) { if (!S.plan.review) { S.plan.review = pickReview(); } return; }
  S.plan = { date: t, target: cardsToday(8).length, done: 0, review: pickReview(), reviewed: false, habit: weak[0]?.habit ?? 'Juga una partida i, abans de cada jugada, mira els escacs i les captures de tots dos bàndols.', habitDone: false, complete: false };
  if (S.cards.size) kv('plan', S.plan);
}
function pickReview() {
  const done: string[] = JSON.parse(store.get('entrenadora-repassades:' + S.user) ?? '[]'), c = S.games.filter(g => S.an.get(g.id)?.mistakes.some(m => m.sev !== 'imprecisio') && !done.includes(g.id));
  return (c.find(g => g.result === 'loss') ?? c[0])?.id;
}
function planCheck() {
  const p = S.plan!; const ok = p.done >= p.target && (p.reviewed || !p.review) && p.habitDone;
  if (ok && !p.complete) { p.complete = true; if (!S.days.includes(p.date)) S.days.push(p.date); kv('days', S.days); }
  kv('plan', p);
}

/* ---------- Sincronització i anàlisi ---------- */
async function doSync() {
  if (S.syncing || S.demo) return; const e = epoch; S.syncing = true; S.msg = ''; S.progress = 'Busco les teves partides a Chess.com…'; status();
  try {
    let n = 0;
    await sync(S.user, S.months, async (g, closed, i, tot) => {
      if (e !== epoch) throw new Error('canvi'); n += await addGames(g); if (closed) { S.months.push(closed); await kv('months', S.months); }
      S.progress = `Baixant partides: mes ${i} de ${tot}`; refresh(); render(true);
    });
    if (e !== epoch) return;
    S.lastSync = Date.now(); kv('lastSync', S.lastSync); S.msg = n ? `${n} ${n === 1 ? 'partida nova' : 'partides noves'}.` : S.games.length ? 'No hi ha partides noves.' : 'No he trobat cap partida estàndard dels últims 3 mesos.';
  } catch (x) { if (e !== epoch) return; S.msg = (x as Error).message; }
  S.syncing = false; S.progress = ''; refresh(); render(true); runAnalysis();
}
let engine: Engine | null = null;
const getEngine = async () => (engine ??= (await import('./worker.ts')).startEngine());
const pending = () => S.games.slice(0, S.limit).filter(g => !S.an.has(g.id) && !S.bad.has(g.id));
async function runAnalysis() {
  if (S.running || S.paused || S.demo || !pending().length) return; const e = epoch; S.running = true;
  try {
    const eng = await getEngine();
    for (let g; !S.paused && e === epoch && (g = pending()[0]);) {
      const left = pending().length;
      const show = (f: number) => { if (e === epoch) { S.progress = `Analitzant contra ${g!.opp}: ${Math.round(f * 100)} % · ${left} ${left === 1 ? 'pendent' : 'pendents'}`; status(); } };
      show(0); let a: Analysis;
      try { a = await analyse(g, eng.evaluate, show); } catch (x) { if (/motor/i.test((x as Error).message)) throw x; S.bad.add(g.id); continue; }
      if (e !== epoch) return;
      S.an.set(g.id, a); await S.db!.put('analyses', [[g.id, a]]); await addCards(makeCards(g, a, dayStr())); refresh(); render(true);
    }
  } catch (x) { engine = null; if (e === epoch) { S.paused = true; S.msg = `L’anàlisi s’ha aturat: ${(x as Error).message}. Pots reprendre-la.`; } }
  if (e !== epoch) return; S.running = false; S.progress = ''; status();
}

/* ---------- Tauler ---------- */
const other = { white: 'black', black: 'white' } as const;
function board(el: HTMLElement, fen: string, o: { side: Game['color']; last?: string; play?: (uci: string) => void; arrows?: [string, string][] }) {
  cg?.destroy(); const c = new Chess(fen), dests = new Map<Key, Key[]>();
  if (o.play) for (const m of c.moves({ verbose: true })) dests.set(m.from as Key, [...(dests.get(m.from as Key) ?? []), m.to as Key]);
  const turn = c.turn() === 'w' ? 'white' : 'black';
  el.innerHTML = '<div></div>';
  cg = Chessground(el.firstElementChild as HTMLElement, {
    fen, orientation: o.side, turnColor: turn, check: c.isCheck(), lastMove: o.last ? [o.last.slice(0, 2) as Key, o.last.slice(2, 4) as Key] : undefined, viewOnly: !o.play, coordinates: true,
    movable: { free: false, color: o.play ? turn : undefined, dests, showDests: true, events: { after: (a, b) => {
      const p = c.get(a as Square);
      if (p?.type === 'p' && /[18]$/.test(b)) {
        const d = document.createElement('div'); d.className = 'promo'; d.innerHTML = [['q', 'Dama'], ['r', 'Torre'], ['b', 'Alfil'], ['n', 'Cavall']].map(([k, n]) => `<button data-p="${k}">${n}</button>`).join('');
        d.onclick = ev => { const k = (ev.target as HTMLElement).dataset.p; if (k) { d.remove(); o.play!(a + b + k); } }; el.append(d); $('button', d).focus();
      } else o.play!(a + b);
    } } },
    premovable: { enabled: false }, drawable: { enabled: false, autoShapes: (o.arrows ?? []).map(([u, brush]) => ({ orig: u.slice(0, 2) as Key, dest: u.slice(2, 4) as Key, brush })) },
  });
}

/* ---------- Explicació d'un error ---------- */
const V = { m: null as Mistake | null, which: 'good' as 'bad' | 'good', i: 0, side: 'white' as Game['color'] };
let vcg: Api | null = null; const known = new Map<string, { bad?: string; good?: string }>();
function panel(m: Mistake) {
  const d = detail(m), P = esc(catalan(sanOf(m.fen, m.played))), G = esc(catalan(sanOf(m.fen, m.best))), ul = (x: string[]) => x.map(t => `<li>${esc(t)}</li>`).join('');
  return `<p>${esc(d.lead)}</p><h4>Què falla amb ${P}</h4><ul class="why"><li id="tbad" hidden></li>${ul(d.bad)}</ul><h4>Per què ${G} és millor</h4><ul class="why">${ul(d.good)}<li id="tgood" hidden></li></ul>
  <p><b>Per la pròxima:</b> ${esc(d.tip)}</p><h4>Mira-ho al tauler</h4><div class="row tabs"><button data-v="bad" aria-pressed="false">Després de ${P}</button><button data-v="good" aria-pressed="false">Amb ${G}</button></div><div id="var"></div>`;
}
/** Les amenaces es calculen en obrir l'error; la resta de l'explicació surt a l'instant. */
async function wire(m: Mistake, side: Game['color']) {
  vcg?.destroy(); vcg = null; V.m = m; V.side = side; const none = () => { const u = document.querySelector('.why'); if (u && !u.querySelector('li:not([hidden])')) u.previousElementSibling!.remove(); };
  const k = m.fen + m.played, box = $('#tbad');
  try { if (!known.has(k)) known.set(k, await threats(m, (await getEngine()).evaluate)); } catch { none(); return; }
  if (!box.isConnected) return; const t = known.get(k)!;
  for (const [id, x] of [['#tbad', t.bad], ['#tgood', t.good]] as const) if (x) { $(id).textContent = x; $(id).hidden = false; }
  none();
}
function drawVar() {
  const l = lines(V.m!)[V.which]; V.i = Math.max(0, Math.min(l.length - 1, V.i)); const x = l[V.i], n = V.m!.ply;
  document.querySelectorAll<HTMLElement>('[data-v]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === V.which)));
  if (!document.querySelector('#vb')) $('#var').innerHTML = '<div class="board mini" id="vb"><div></div></div><div class="row" style="justify-content:center"><button class="alt" data-vs="-1" aria-label="Enrere en la variant">←</button><button class="alt" data-vs="1" aria-label="Endavant en la variant">→</button></div><p id="vm" class="small" aria-live="polite"></p>';
  $<HTMLButtonElement>('[data-vs="-1"]').disabled = V.i === 0; $<HTMLButtonElement>('[data-vs="1"]').disabled = V.i === l.length - 1;
  $('#vm').innerHTML = l.map((y, i) => { const p = n + i, no = !(p % 2) ? `${(p >> 1) + 1}. ` : i ? '' : `${(p >> 1) + 1}… `, s = no + esc(catalan(y.san)); return i === V.i ? `<b>${s}</b>` : s; }).join(' ');
  const o = { fen: x.after, orientation: V.side, lastMove: [x.from, x.to] as Key[], check: /[+#]/.test(x.san), turnColor: x.color === 'w' ? 'black' as const : 'white' as const };
  if (vcg) vcg.set(o); else vcg = Chessground($('#vb').firstElementChild as HTMLElement, { ...o, viewOnly: true, coordinates: true, drawable: { enabled: false } });
}

/* ---------- Pantalles ---------- */
const NAV = [['avui', 'Avui'], ['entrena', 'Entrena'], ['partides', 'Partides'], ['diagnostic', 'Diagnòstic'], ['progres', 'Progrés']];
function status() {
  const busy = S.syncing || S.running, left = S.user && !S.demo ? pending().length : 0, el = $('#status');
  const act = S.running && !S.paused ? '<button class="link" data-a="pause">Atura</button>' : S.paused && left ? '<button class="link" data-a="resume">Reprèn</button>' : S.msg ? '<button class="link" data-a="clear">D’acord</button>' : '';
  const text = S.demo ? 'Dades d’exemple: partides generades per ordinador.' : S.paused && left && !S.msg ? `Anàlisi aturada · ${left} pendents` : busy ? S.progress : S.msg;
  el.innerHTML = S.user && text ? `<div><span>${esc(text)}</span>${S.demo ? '<button class="link" data-a="leave">Posa el meu usuari</button>' : act}</div>` : '';
}
/** soft: actualització de fons; no toca les pantalles on s'està jugant o escrivint. */
function render(soft = false) {
  status(); if (soft && ['entrena', 'partida', 'configuracio'].includes(S.view)) return;
  cg?.destroy(); cg = null;
  $('#top').innerHTML = S.user ? `<div><b>Entrenadora d’escacs</b><a href="#configuracio">${S.demo ? 'Exemple' : esc(S.user)} · Configuració</a></div>` : '';
  $('#nav').innerHTML = S.user ? NAV.map(([k, n]) => `<a href="#${k}" ${k === S.view || (k === 'partides' && S.view === 'partida') ? 'aria-current="page"' : ''}>${n}</a>`).join('') : '';
  if (!S.user) return welcome();
  ({ avui, entrena, partides, partida, diagnostic, progres, configuracio } as Record<string, () => void>)[S.view]();
}
function welcome() {
  app.innerHTML = `<section class="field" style="min-height:100vh"><div class="wrap two"><div class="stackv"><h1>Entrena amb els errors de les teves partides</h1><p>Descarrego les partides acabades dels últims 3 mesos, les analitzo i et preparo 15 minuts d’entrenament cada dia.</p>
  <form id="login" class="stackv"><label for="user">El teu usuari de Chess.com<input id="user" required maxlength="40" pattern="[A-Za-z0-9_\\-]+" autocomplete="off" autocapitalize="none" spellcheck="false"></label><div class="row"><button>Comença</button><button type="button" class="alt" data-a="demo">Prova-ho amb exemples</button></div></form>
  <p class="mut small">Només cal el nom públic, mai la contrasenya. Tot es desa en aquest navegador.</p></div><div class="board" id="b"></div></div></section>`;
  board($('#b'), 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/2P2N2/PP1P1PPP/RNBQK2R w KQkq - 1 5', { side: 'white', last: 'g8f6' });
  $('#login').onsubmit = e => { e.preventDefault(); open($<HTMLInputElement>('#user').value.trim()); };
}
async function open(u: string) { if (!u || (u.toLowerCase() === DEMO)) u = DEMO; app.innerHTML = '<p class="wrap">Carregant…</p>'; await load(u); go('avui'); if (!S.demo) { if (Date.now() - S.lastSync > 18e5) doSync(); else runAnalysis(); } }
function empty() {
  app.innerHTML = `<div class="wrap stackv"><h1>${S.syncing ? 'Estic baixant les teves partides' : S.games.length ? 'Estic buscant els teus errors' : 'Encara no hi ha partides'}</h1><p>${S.games.length ? 'Quan acabi la primera partida et podré proposar exercicis. Deixa la pàgina oberta.' : S.syncing ? 'Trigarà uns segons: demano els mesos d’un en un.' : 'Torna a sincronitzar o importa un fitxer PGN des de Configuració.'}</p>${S.syncing || S.games.length ? '' : '<div class="row"><button data-a="sync">Sincronitza</button><a class="btn alt" href="#configuracio">Importa un PGN</a></div>'}</div>`;
}
function avui() {
  if (!S.an.size) return empty();
  const p = S.plan!, left = Math.max(0, p.target - p.done), next = cardsToday(1)[0], g = S.games.find(x => x.id === p.review), n = streak(S.days, dayStr());
  const tick = (on: boolean) => `<span class="tick ${on ? 'on' : ''}">${on ? '✓' : ''}</span>`;
  const head = p.complete ? 'Feina feta per avui' : left ? `Avui et ${left === 1 ? 'toca 1 exercici' : `toquen ${left} exercicis`}` : p.review && !p.reviewed ? 'Ara, repassa una partida' : 'Et queda posar-ho en pràctica';
  app.innerHTML = `<section class="field"><div class="wrap two"><div class="stackv"><h1>${head}</h1>
  <p>${weak[0] ? `Prioritat: ${esc(weak[0].title.charAt(0).toLowerCase() + weak[0].title.slice(1))}.` : `Em calen ${MIN_GAMES} partides analitzades per trobar els teus punts febles; de moment en tinc ${S.an.size}.`}</p>
  <div class="row">${left && next ? '<button data-a="train">Comença</button>' : p.review && !p.reviewed ? '<button data-a="review">Repassa la partida</button>' : next ? '<button data-a="train">Fes més exercicis</button>' : ''}</div><p class="mut">${n ? `Ratxa: ${n} ${n === 1 ? 'dia' : 'dies'}` : 'Completa el pla d’avui per començar la ratxa.'}</p></div>${next ? '<div class="board" id="b"></div>' : ''}</div></section>
  <section class="wrap stackv"><h2>Pla de 15 minuts</h2><ul class="list">
  <li><button class="item" data-a="train" ${next ? '' : 'disabled'}>${tick(p.done >= p.target)}<span><b>Exercicis de les teves partides</b><span class="mut">${p.target ? `${Math.min(p.done, p.target)} de ${p.target} fets` : 'Avui no te’n toca cap'}</span></span><span class="num">8 min</span></button></li>
  ${g ? `<li><button class="item" data-a="review">${tick(p.reviewed)}<span><b>Repassa la partida contra ${esc(g.opp)}</b><span class="mut">${RES[g.result]}, ${date(g.endTime)}: mira tots els moments clau.</span></span><span class="num">5 min</span></button></li>` : ''}
  <li><button class="item" data-a="habit" aria-pressed="${p.habitDone}">${tick(p.habitDone)}<span><b>Objectiu per a la pròxima partida</b><span class="mut">${esc(p.habit)} Marca-ho quan ho hagis fet.</span></span><span class="num">2 min</span></button></li></ul></section>`;
  if (next) board($('#b'), next.fen, { side: next.color, last: next.prev });
}

function startSession(focus = '') {
  const w = weak.find(x => x.id === focus), all = [...S.cards.values()], left = Math.max(0, S.plan!.target - S.plan!.done);
  const list = w ? session(all.filter(w.match), dayStr(), 10, w.match) : cardsToday(left || 8);
  S.focus = focus; S.sess = list.length ? { list, i: 0, failed: false, solved: false, tries: 0, ok: 0, total: list.length, note: '', hint: false, showed: false } : null;
}
function entrena() {
  if (!S.sess) startSession(S.focus);
  const s = S.sess;
  if (!s) {
    const nx = [...S.cards.values()].map(c => c.due).filter(d => d > dayStr()).sort()[0];
    app.innerHTML = `<div class="wrap stackv"><h1>No tens exercicis pendents</h1><p>${nx ? `El pròxim repàs és el ${new Date(nx + 'T12:00').toLocaleDateString('ca', { day: 'numeric', month: 'long' })}.` : 'Els exercicis surten dels errors clars de les partides analitzades.'}</p><div><a class="btn" href="#avui">Torna a avui</a></div></div>`; S.focus = ''; return;
  }
  if (s.i >= s.list.length) {
    app.innerHTML = `<section class="field"><div class="wrap stackv"><h1>${s.ok} de ${s.total} encertats a la primera</h1><p>${s.ok === s.total ? 'Molt bé. Tornaran d’aquí a uns dies per comprovar que els recordes.' : 'Els que has fallat els has repetit al final i tornaran demà.'}</p><div class="row"><button data-a="done">Continua el pla</button><button class="alt" data-a="more">Més exercicis</button></div></div></section>`; return;
  }
  const c = s.list[s.i], g = S.games.find(x => x.id === c.gameId), sol = c.solutions[0], end = s.solved || s.showed, mk = S.an.get(c.gameId)?.mistakes.find(m => m.ply === c.ply);
  app.innerHTML = `<div class="wrap two top"><div class="board" id="b"></div><div class="stackv"><p class="mut num">Exercici ${s.i + 1} de ${s.list.length}</p><h1 style="font-size:30px">${c.color === 'white' ? 'Juguen blanques' : 'Juguen negres'}</h1>
  <div id="say" class="say" aria-live="polite">${end ? `<div class="row" style="justify-content:space-between;flex-wrap:nowrap"><h3 class="${s.solved && !s.failed ? 'good' : ''}">${s.solved ? (s.failed ? 'Ara sí' : 'Correcte') : `La jugada era ${esc(catalan(sanOf(c.fen, sol)))}`}</h3><button data-a="next">Següent</button></div>${mk ? panel(mk) : `<p>A la partida vas jugar ${esc(catalan(sanOf(c.fen, c.played)))}. ${esc(c.text)}</p>`}${!mk && c.line.length ? `<p class="mut small">Variant del motor: ${esc(c.line.map(catalan).join(' '))}</p>` : ''}` : `<p>${s.note || 'Troba la jugada bona. En aquesta posició et vas equivocar.'}</p>`}</div>
  ${end ? '' : `<div class="row"><button class="alt" data-a="hint" ${s.hint ? 'disabled' : ''}>Pista</button><button class="alt" data-a="show">Mostra la solució</button></div>`}
  ${g ? `<p class="mut small">Partida contra ${esc(g.opp)}, ${date(g.endTime)}</p>` : ''}</div></div>`;
  if (end) { if (mk) wire(mk, c.color); const x = new Chess(c.fen); playUci(x, sol); board($('#b'), x.fen(), { side: c.color, last: sol }); if (matchMedia('(min-width:680px)').matches) $('[data-a=next]').focus(); }
  else { board($('#b'), c.fen, { side: c.color, last: c.prev, play: u => attempt(c, u) }); if (s.hint) cg!.setAutoShapes([{ orig: sol.slice(0, 2) as Key, brush: 'green' }]); }
}
const sanOf = (fen: string, uci: string) => playUci(new Chess(fen), uci)?.san ?? uci;
function attempt(c: Card, uci: string) {
  const s = S.sess!, ok = c.solutions.includes(uci);
  if (ok) { s.solved = true; if (!s.failed) grade(c, true); }
  else { s.note = `<b class="bad">${esc(catalan(sanOf(c.fen, uci)))} no és la millor.</b> ${uci === c.played ? 'És la que vas jugar a la partida.' : 'Torna-ho a provar.'}`; if (!s.failed) grade(c, false); }
  entrena();
}
/** Només compta el primer intent. Si es falla, l'exercici torna al final de la sessió. */
function grade(c: Card, ok: boolean) {
  const s = S.sess!, again = s.i >= s.total; s.failed = !ok;
  const now = S.cards.get(c.id)!, up = review(now, ok, dayStr()); S.cards.set(c.id, up); S.db!.put('cards', [[c.id, up]]).catch(() => {});
  S.attempts.push({ date: dayStr(), card: c.id, ok }); kv('attempts', S.attempts);
  if (!ok && s.list.filter(x => x.id === c.id).length < 3) s.list.push(c);
  if (!again) { if (ok) s.ok++; if (S.plan!.date !== dayStr()) ensurePlan(); S.plan!.done++; planCheck(); }
}

let filter = 'tot';
function partides() {
  if (!S.games.length) return empty();
  const cl = [...new Set(S.games.map(g => g.timeClass))]; if (filter !== 'tot' && !cl.includes(filter)) filter = 'tot';
  const l = S.games.filter(g => filter === 'tot' || g.timeClass === filter), wait = S.games.filter(g => !S.an.has(g.id)).length;
  app.innerHTML = `<div class="wrap stackv"><h1>Partides</h1><p class="mut">${S.games.length} partides, ${S.an.size} analitzades.</p><div class="row tabs">${['tot', ...cl].map(k => `<button data-f="${k}" aria-pressed="${k === filter}">${k === 'tot' ? 'Totes' : esc(CLS[k] ?? k)}</button>`).join('')}</div>
  <ul class="list">${l.slice(0, S.shown).map(g => { const a = S.an.get(g.id), n = a?.mistakes.filter(m => m.sev === 'greu').length ?? 0; return `<li><button class="item" data-g="${esc(g.id)}"><span class="res" title="${RES[g.result]}">${{ win: '1', loss: '0', draw: '½' }[g.result]}</span><span><b>${esc(g.opp)} (${g.oppRating})</b><span class="mut small">${RES[g.result]} · ${esc(g.opening || 'Obertura desconeguda')} · ${date(g.endTime)}</span></span><span class="small">${a ? (n ? `<b class="bad">${n} ${n === 1 ? 'greu' : 'greus'}</b>` : 'Cap greu') : S.bad.has(g.id) ? 'No llegible' : 'Pendent'}</span></button></li>`; }).join('')}</ul>
  <div class="row">${l.length > S.shown ? '<button class="alt" data-a="showmore">Mostra’n més</button>' : ''}${!S.demo && wait && !pending().length ? `<button data-a="analysemore">Analitza ${Math.min(BATCH, wait)} partides més</button>` : ''}</div></div>`;
}
function openGame(id: string, ply?: number) { S.gameId = id; const m = S.an.get(id)?.mistakes.filter(x => x.sev !== 'imprecisio') ?? []; S.at = ply ?? m[0]?.ply ?? 0; seen = new Set(); S.view = 'partida'; if (location.hash !== '#partida') location.hash = 'partida'; else render(); }
let seen = new Set<number>();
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
  app.innerHTML = `<div class="wrap two top"><div class="stackv"><div class="board" id="b"></div><div class="row" style="justify-content:center"><button class="alt" data-s="-1" ${S.at ? '' : 'disabled'} aria-label="Jugada anterior">←</button><span class="num">${S.at < h.length ? `${num(S.at)} ${esc(catalan(h[S.at].san))}` : 'Final'}</span><button class="alt" data-s="1" ${S.at < h.length ? '' : 'disabled'} aria-label="Jugada següent">→</button></div></div>
  <div class="stackv"><div><h1 style="font-size:32px">Contra ${esc(g.opp)}</h1><p class="mut">${RES[g.result]} amb ${g.color === 'white' ? 'blanques' : 'negres'} · ${esc(g.opening)} · ${date(g.endTime)}</p></div>
  ${a ? `<div><p class="small">La teva probabilitat de guanyar: <b class="num">${me} %</b></p><div class="bar"><i style="width:${me}%"></i></div></div>` : '<p>Aquesta partida encara no està analitzada.</p>'}
  ${m ? `<div class="say"><h3 class="${m.sev === 'greu' ? 'bad' : ''}">${{ greu: 'Error greu', error: 'Error', imprecisio: 'Imprecisió' }[m.sev]}: ${num(m.ply)} ${esc(catalan(h[m.ply].san))}</h3>${panel(m)}<p class="mut small">${m.spent !== undefined ? `Hi vas pensar ${Math.round(m.spent)} s. ` : ''}Fletxa vermella: la teva jugada. Verda: la millor.</p></div>` : ''}
  ${key.length ? `<h3>Moments clau</h3><div class="moments">${key.map(x => `<button data-ply="${x.ply}" aria-pressed="${x === m}">${num(x.ply)} ${esc(catalan(h[x.ply].san))}</button>`).join('')}</div>` : a ? '<p>No hi has fet cap error important.</p>' : ''}
  <div class="row">${nx ? `<button data-ply="${nx.ply}">Moment següent</button>` : last && S.plan!.review === g.id ? '<a class="btn" href="#avui">Continua el pla</a>' : ''}${g.url ? `<a class="btn alt" target="_blank" rel="noopener" href="${esc(g.url)}">Obre-la a Chess.com</a>` : ''}</div></div></div>`;
  board($('#b'), fen, { side: g.color, last: h[S.at - 1]?.lan, arrows: m ? [[m.played, 'red'], [m.best, 'green']] : [] }); if (m) wire(m, g.color);
}
function diagnostic() {
  if (!S.an.size) return empty();
  const top = weak.slice(0, 3), max = top[0]?.cost || 1;
  app.innerHTML = `<div class="wrap stackv"><h1>${top.length ? 'Què et fa perdre més' : 'Encara no hi ha prou dades'}</h1><p class="mut">${top.length ? `Basat en ${S.an.size} partides analitzades. La barra compara el pes estimat de cada punt feble; poden coincidir en els mateixos errors.` : S.an.size < MIN_GAMES ? `Calen almenys ${MIN_GAMES} partides analitzades; en tinc ${S.an.size}.` : `En ${S.an.size} partides no hi ha cap patró prou repetit. És millor no treure’n conclusions.`}</p>
  <div>${top.map(w => `<section class="weak"><h2>${esc(w.title)}</h2><div class="bar"><i style="width:${(w.cost / max) * 100}%"></i></div><p>${esc(w.stat)}</p><p><b>Què fer-hi:</b> ${esc(w.advice)}</p><div class="row">${[...S.cards.values()].some(c => c.due <= dayStr() && w.match(c)) ? `<button data-w="${esc(w.id)}">Entrena-ho</button>` : ''}${w.refs.map(r => `<button class="alt" data-g="${esc(r.game)}" ${r.ply !== undefined ? `data-ply="${r.ply}"` : ''}>${esc(S.games.find(g => g.id === r.game)?.opp)}${r.ply !== undefined ? `, jugada ${(r.ply >> 1) + 1}` : ''}</button>`).join('')}</div></section>`).join('')}</div>
  <h2>Obertures</h2><div class="scroll"><table><thead><tr><th>Obertura</th><th>Color</th><th>Partides</th><th>Punts</th></tr></thead><tbody>${openings(S.games).slice(0, 10).map(o => `<tr><td>${esc(o.name)}</td><td>${o.color === 'white' ? 'Blanques' : 'Negres'}</td><td class="num">${o.n}</td><td class="num">${Math.round(o.score * 100)} %</td></tr>`).join('')}</tbody></table></div></div>`;
}
interface Pt { x: string; y: number }
function chart(id: string, title: string, pts: Pt[], fmt: (n: number) => string, zero = false) {
  const el = $('#' + id); if (pts.length < 2) { el.innerHTML = `<h2>${title}</h2><p class="mut">Falten dades: calen almenys dos punts.</p>`; return; }
  el.innerHTML = `<h2>${title}</h2><p class="tip"></p><svg class="ch" role="img" aria-label="${title}: de ${fmt(pts[0].y)} a ${fmt(pts.at(-1)!.y)}"></svg><details><summary>Mostra les dades</summary><div class="scroll" style="max-height:260px"><table><tbody>${pts.map(p => `<tr><td>${esc(p.x)}</td><td class="num">${fmt(p.y)}</td></tr>`).join('')}</tbody></table></div></details>`;
  const svg = el.querySelector('svg')!, tip = $('.tip', el), ys = pts.map(p => p.y); let lo = zero ? 0 : Math.min(...ys), hi = Math.max(...ys); if (hi === lo) hi = lo + 1; const pad = zero ? 0 : (hi - lo) * 0.1; lo -= pad; hi += (hi - lo) * 0.08;
  const say = (i: number) => (tip.innerHTML = `<b class="num">${fmt(pts[i].y)}</b> <span class="mut">${esc(pts[i].x)}</span>`);
  const draw = () => {
    const W = svg.clientWidth || 340, H = 210, L = 46, X = (i: number) => L + (i / (pts.length - 1)) * (W - L - 10), Y = (v: number) => 10 + (1 - (v - lo) / (hi - lo)) * (H - 40), t = [0, 0.5, 1].map(f => lo + (hi - lo) * 0.92 * f);
    svg.innerHTML = t.map(v => `<line x1="${L}" x2="${W}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/><text x="0" y="${Y(v) + 4}">${fmt(v)}</text>`).join('') + `<path d="M${pts.map((p, i) => `${X(i).toFixed(1)} ${Y(p.y).toFixed(1)}`).join('L')}" fill="none" stroke="var(--act)" stroke-width="2" stroke-linejoin="round"/><text x="${L}" y="${H - 6}">${esc(pts[0].x)}</text><text x="${W - 4}" y="${H - 6}" text-anchor="end">${esc(pts.at(-1)!.x)}</text><line class="cross" y1="10" y2="${H - 30}" stroke="var(--mut)" visibility="hidden"/><circle r="5" cx="${X(pts.length - 1)}" cy="${Y(ys.at(-1)!)}" fill="var(--act)" stroke="var(--bg)" stroke-width="2"/>`;
    const mv = (i: number, on: boolean) => { const l = svg.querySelector('.cross')!, c = svg.querySelector('circle')!; l.setAttribute('visibility', on ? 'visible' : 'hidden'); l.setAttribute('x1', `${X(i)}`); l.setAttribute('x2', `${X(i)}`); c.setAttribute('cx', `${X(i)}`); c.setAttribute('cy', `${Y(pts[i].y)}`); say(i); };
    svg.onpointermove = svg.onpointerdown = e => { const i = Math.round(((e.clientX - svg.getBoundingClientRect().left - L) / (W - L - 10)) * (pts.length - 1)); mv(Math.max(0, Math.min(pts.length - 1, i)), true); };
    svg.onpointerleave = () => mv(pts.length - 1, false);
  };
  say(pts.length - 1); draw(); new ResizeObserver(draw).observe(svg);
}
function progres() {
  const t = dayStr(), wk = S.attempts.filter(a => a.date > addDays(t, -7)), cl = [...new Set(S.games.filter(g => g.rating).map(g => g.timeClass))], old = [...S.games].reverse();
  if (!cl.includes(S.cls)) S.cls = cl.sort((a, b) => old.filter(g => g.timeClass === b).length - old.filter(g => g.timeClass === a).length)[0] ?? '';
  app.innerHTML = `<section class="field"><div class="wrap stackv"><h1>Progrés</h1><div class="kpis"><div><b class="num">${streak(S.days, t)}</b>${streak(S.days, t) === 1 ? 'dia' : 'dies'} de ratxa</div><div><b class="num">${wk.length ? Math.round((wk.filter(a => a.ok).length / wk.length) * 100) + ' %' : '–'}</b>encert en 7 dies</div><div><b class="num">${[...S.cards.values()].filter(c => c.box >= 3).length}</b>exercicis consolidats</div></div></div></section>
  <div class="wrap stackv" style="gap:36px"><div class="stackv"><div class="row tabs">${cl.map(k => `<button data-c="${esc(k)}" aria-pressed="${k === S.cls}">${esc(CLS[k] ?? k)}</button>`).join('')}</div><section id="elo"></section></div><section id="err"></section><section id="acc"></section></div>`;
  chart('elo', `Elo en ${(CLS[S.cls] ?? '').toLowerCase()}`, old.filter(g => g.timeClass === S.cls && g.rating).map(g => ({ x: date(g.endTime), y: g.rating })), n => String(Math.round(n)));
  const an = old.filter(g => S.an.has(g.id)), gr = an.map(g => S.an.get(g.id)!.mistakes.filter(m => m.sev === 'greu').length);
  chart('err', 'Errors greus per partida, mitjana de 5', an.slice(4).map((g, i) => ({ x: date(g.endTime), y: gr.slice(i, i + 5).reduce((s, x) => s + x, 0) / 5 })), n => dec(n), true);
  const by = new Map<string, Attempt[]>(); S.attempts.forEach(a => by.set(a.date, [...(by.get(a.date) ?? []), a]));
  chart('acc', 'Encert als exercicis per dia', [...by].map(([d, x]) => ({ x: new Date(d + 'T12:00').toLocaleDateString('ca', { day: 'numeric', month: 'short' }), y: (x.filter(a => a.ok).length / x.length) * 100 })), n => `${Math.round(n)} %`, true);
}
function configuracio() {
  app.innerHTML = `<div class="wrap stackv" style="max-width:680px;gap:32px"><h1>Configuració</h1>
  <section class="stackv"><h2>${S.demo ? 'Estàs veient l’exemple' : esc(S.user)}</h2><p class="mut">${S.demo ? 'El que facis aquí no es barreja amb les teves dades.' : S.lastSync ? `Última sincronització: ${new Date(S.lastSync).toLocaleString('ca', { dateStyle: 'medium', timeStyle: 'short' })}` : 'Encara no s’ha sincronitzat.'}</p><div class="row">${S.demo ? '' : '<button data-a="sync">Sincronitza ara</button>'}<button class="${S.demo ? '' : 'alt'}" data-a="leave">Canvia d’usuari</button></div></section>
  ${S.demo ? '' : `<section class="stackv"><h2>Importa partides en PGN</h2><p>Si la sincronització falla, descarrega les partides des del teu arxiu de Chess.com i obre aquí el fitxer.</p><label for="pgnf">Fitxer PGN<input id="pgnf" type="file" accept=".pgn,.txt"></label><label for="pgnt">O enganxa el text<textarea id="pgnt" rows="4"></textarea></label><div><button class="alt" data-a="pgn">Importa el text</button></div><p id="pgnm" role="status"></p></section>`}
  <section class="stackv"><h2>Còpia de seguretat</h2><p>Les dades només són en aquest navegador. Fes-ne una còpia per passar-les a un altre dispositiu.</p><div class="row"><button data-a="export">Descarrega la còpia</button></div><label for="imp">Restaura una còpia<input id="imp" type="file" accept=".json"></label><p id="impm" role="status"></p></section>
  <p class="mut small">Programari lliure (GPL-3.0). Anàlisi amb Stockfish 19. No està afiliada a Chess.com. Només analitza partides acabades.</p></div>`;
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
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(d)], { type: 'application/json' })); a.download = `entrenadora-${S.user}-${dayStr()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
async function restore(t: string) {
  try {
    const d = JSON.parse(t); if (d.app !== 'entrenadora-escacs' || typeof d.user !== 'string' || STORES.some(s => !Array.isArray(d[s]))) throw 0;
    await load(d.user); for (const s of STORES) await S.db!.put(s, d[s]); await load(d.user); S.msg = 'Còpia restaurada.'; go('avui'); runAnalysis();
  } catch { const m = document.querySelector('#impm'); if (m) m.textContent = 'Aquest fitxer no és una còpia vàlida.'; }
}

/* ---------- Accions ---------- */
function go(v: string) { S.view = v; if (location.hash.slice(1) !== v) location.hash = v; else { render(); scrollTo(0, 0); } }
const ACT: Record<string, () => void> = {
  demo: () => open(DEMO), sync: () => { doSync(); render(true); }, clear: () => { S.msg = ''; status(); },
  pause: () => { S.paused = true; status(); }, resume: () => { S.paused = false; S.msg = ''; runAnalysis(); },
  leave: () => { epoch++; S.user = ''; S.running = S.syncing = false; store.set('entrenadora-usuari', null); go('avui'); },
  train: () => { startSession(); go('entrena'); }, more: () => { startSession(S.focus); render(); }, done: () => { S.sess = null; S.focus = ''; go('avui'); },
  next: () => { const s = S.sess!; Object.assign(s, { i: s.i + 1, failed: false, solved: false, note: '', hint: false, showed: false }); render(); },
  hint: () => { S.sess!.hint = true; S.sess!.note = 'Mira la peça marcada.'; render(); },
  show: () => { const s = S.sess!; s.showed = true; if (!s.failed) grade(s.list[s.i], false); render(); },
  review: () => S.plan?.review && openGame(S.plan.review), habit: () => { S.plan!.habitDone = !S.plan!.habitDone; planCheck(); render(); },
  showmore: () => { S.shown += 40; render(); }, analysemore: () => { const w = S.games.filter(g => S.an.has(g.id)).length; S.limit = Math.max(S.limit, w) + BATCH; kv('limit', S.limit); runAnalysis(); render(); },
  pgn: () => importPgn($<HTMLTextAreaElement>('#pgnt').value), export: backup,
};
document.addEventListener('click', e => {
  const b = (e.target as HTMLElement).closest<HTMLElement>('button'); if (!b) return; const d = b.dataset;
  if (d.a) ACT[d.a]?.(); else if (d.g) openGame(d.g, d.ply ? +d.ply : undefined); else if (d.w) { startSession(d.w); go('entrena'); }
  else if (d.v) { V.which = d.v as 'bad' | 'good'; V.i = 0; drawVar(); } else if (d.vs) { V.i += +d.vs; drawVar(); }
  else if (d.ply) { S.at = +d.ply; render(); } else if (d.s) { S.at += +d.s; render(); } else if (d.f) { filter = d.f; S.shown = 40; render(); } else if (d.c) { S.cls = d.c; render(); }
});
document.addEventListener('keydown', e => { if (S.view === 'partida' && S.user && /^Arrow(Left|Right)$/.test(e.key)) { S.at += e.key === 'ArrowLeft' ? -1 : 1; render(); } });
const route = () => { const h = location.hash.slice(1); S.view = [...NAV.map(x => x[0]), 'configuracio', 'partida'].includes(h) ? h : 'avui'; if (S.view !== 'entrena') { S.sess = null; S.focus = ''; } if (S.user) { ensurePlan(); render(); scrollTo(0, 0); } else render(); };
addEventListener('hashchange', route);
document.addEventListener('visibilitychange', () => { if (!document.hidden && S.user && S.plan?.date !== dayStr()) { ensurePlan(); render(true); } });
(async () => { const u = store.get('entrenadora-usuari'); if (u) { const v = location.hash.slice(1); await open(u); if (v && v !== 'partida' && v !== 'avui') go(v); } else route(); })();
