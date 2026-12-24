import { Chess } from 'chess.js';
import { catalan } from './core.ts';
import { ICON, marks as marques, thumb } from './aspecte.ts';
import { CURSOS, type Curs } from './cursos.ts';
import { apren, nomLinia, passos, pendents, quantes, repassa, seguent } from './domini.ts';
import { ESCOLA, LLICONS, type Llico } from './escola.ts';
import { LINIES } from './linies.ts';
import { $, app, board, esc, go, kv, render, S, weak, X } from './main.ts';
import { lessonDone, pantalles, startGame, startTheme } from './pantalles.ts';

const cat = (s: string) => esc(catalan(s)), save = () => kv('escola', S.school);
/** FEN o jugades des del començament. */
export const posicio = (p: string) => { if (p.includes('/')) return new Chess(p); const c = new Chess(); for (const s of p.split(' ').filter(Boolean)) c.move(s); return c; };
const shapes = (m: string[], brush = 'green') => m.map(x => (x.length > 2 ? { orig: x.slice(0, 2), dest: x.slice(2, 4), brush } : { orig: x, brush })) as any[];
export const due = () => pendents(S.school, S.courses);
const baix = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
let tick = 0;

/* ---------- Repàs: una cua de variants i lliçons ---------- */
let Q: { l: string[]; i: number; res: boolean[] } | null = null;
export function repas() {
  const l = due(), known = Object.keys(S.school).length;
  if (Q && Q.i >= Q.l.length) {
    const ok = Q.res.filter(Boolean).length; app.innerHTML = `<section class="field"><div class="wrap stackv"><h1>${ok} de ${Q.l.length} recordades</h1>${marques(Q.res, Q.l.length, -1)}<p>${ok === Q.l.length ? 'Molt bé. Cada vegada trigaran més dies a tornar.' : 'Les que han fallat tornaran demà. És normal: així és com es queden.'}</p><div class="row">${l.length ? '<button data-x="repassa">Segueix repassant</button>' : ''}<a class="btn ${l.length ? 'alt' : ''}" href="#avui">Torna a Avui</a></div></div></section>`; return;
  }
  const next = Object.values(S.school).map(x => x.due).sort()[0];
  app.innerHTML = `<div class="wrap stackv"><h1>Repàs</h1><p class="mut">El que aprens torna al cap d’uns dies perquè no se t’oblidi. Si ho recordes, cada vegada triga més a tornar.</p>${l.length ? `<div class="row"><button data-x="repassa">Repassa ${l.length === 1 ? 'el que toca' : `${Math.min(6, l.length)} ara`}</button></div><ul class="list panell">${l.map(k => `<li><div class="item plain"><span><b>${esc(titol(k))}</b></span></div></li>`).join('')}</ul>` : `<div class="say"><p>${known ? `Avui no toca res.${next ? ` El pròxim repàs és el ${new Date(next + 'T12:00').toLocaleDateString('ca', { day: 'numeric', month: 'long' })}.` : ''}` : 'Encara no hi ha res per repassar. Fes una lliçó de l’escola o d’una obertura i hi apareixerà.'}</p></div><div class="row"><button data-x="vista:escola">Ves a l’escola</button></div>`}</div>`;
}
function titol(k: string) { const [t, id, n] = k.split(':'); if (t === 'l') return LLICONS.find(l => l.id === id)!.name; const c = CURSOS.find(x => x.id === id)!; return `${c.name}: ${baix(nomLinia(c, +n))}`; }
function obreCua() { const k = Q!.l[Q!.i]; if (!k) { if (Q!.l.length) lessonDone('repas', 'Repàs', 'repas'); return show('repas'); } const [t, id, n] = k.split(':'); if (t === 'l') openLlico(LLICONS.find(l => l.id === id)!, true); else openLinia(CURSOS.find(c => c.id === id)!, +n, true); }
const show = (v: string) => { if (S.view === v) { render(); scrollTo(0, 0); } else go(v); };
const cua = (ok: boolean) => { Q!.res[Q!.i] = ok; };
const barra = () => (Q ? marques(Q.res, Q.l.length, Q.i) : '');

/* ---------- Variants ---------- */
interface Lin { c: Curs; k: number; i: number; test: boolean; miss: boolean; note: string; show: boolean; t: number; done: boolean }
let L: Lin | null = null;
const own = (c: Curs, i: number) => i % 2 === (c.side === 'white' ? 0 : 1), fins = (c: Curs, k: number, n: number) => posicio(passos(c, k).slice(0, n).map(x => x[0]).join(' '));
function openLinia(c: Curs, k: number, test: boolean) { L = { c, k, i: own(c, 0) ? 0 : 1, test, miss: false, note: '', show: false, t: ++tick, done: false }; show('linia'); }
function linia() {
  const s = L; if (!s) return go('formacio'); const { c } = s, p = passos(c, s.k), g = fins(c, s.k, s.i), last = g.history({ verbose: true }).at(-1)?.lan, mine = !s.done && own(c, s.i), a = own(c, s.i - 1) ? s.i - 1 : s.i - 2;
  const say = (k: number) => (k >= 0 && k < s.i ? `<p><b class="${own(c, k) ? 'good' : ''}">${own(c, k) ? '' : 'El rival: '}${cat(p[k][0])}.</b> ${esc(p[k][1])}</p>` : ''), intro = !!s.k && s.i <= 1 && !s.test;
  const lan = mine && (s.show || !s.test) ? new Chess(g.fen()).move(p[s.i][0]).lan : '', x = s.k ? LINIES[c.id].l[s.k - 1].x : c.idea;
  const body = s.done ? `<h3 class="${s.test && !s.miss ? 'good' : ''}">${s.test ? (s.miss ? 'Gairebé. Demà hi tornem' : 'La saps de memòria') : 'Ja la coneixes'}</h3><p>${esc(x)}</p>${say(p.length - 2)}${say(p.length - 1)}`
    : `${s.note ? `<p>${s.note}</p>` : intro ? `<p>${esc(x)}</p>${say(s.i - 1)}` : say(a) + (a + 1 < s.i ? say(a + 1) : '')}${mine ? (s.test ? '<p><b>Et toca.</b> Juga la jugada de la línia.</p>' : `<p><b>Et toca: ${cat(p[s.i][0])}.</b> Segueix la fletxa.</p>`) : ''}`;
  const more = s.k + 1 < quantes(c), row = !s.done ? (s.test && !s.show ? '<button class="alt" data-x="ensenya">Mostra-me-la</button>' : '')
    : Q ? '<button data-x="cua">Següent</button>' : s.test ? `${more ? `<button data-x="linia:${c.id}:${s.k + 1}">Variant següent</button>` : ''}<button class="alt" data-x="memoria">Repeteix-la</button><button class="alt" data-x="jugalinia">Juga-la contra el motor</button>` : '<button data-x="memoria">Ara, de memòria</button>';
  app.innerHTML = `<div class="wrap two top"><div class="board" id="b"></div><div class="stackv">${barra()}<div><p class="mut small">${esc(c.name)}</p><h1 style="font-size:calc(26px*var(--k))">${esc(nomLinia(c, s.k))}</h1></div><div class="say" aria-live="polite">${body}</div><div class="row">${row}</div></div></div>`;
  const b = board($('#b'), g.fen(), { side: c.side, last, play: mine ? mou : undefined }); if (lan) b.setAutoShapes(shapes([lan]));
}
function mou(u: string) {
  const s = L!, p = passos(s.c, s.k), m = fins(s.c, s.k, s.i).move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
  if (m.san !== p[s.i][0]) { s.miss = true; s.show = true; s.note = `<b>${cat(m.san)}</b> no és la d’aquesta línia. Mira la fletxa.`; return linia(); }
  s.i++; s.note = ''; s.show = false; const t = s.t = ++tick, fi = () => { if (s.i < p.length) return false; s.done = true; const k = `v:${s.c.id}:${s.k}`; if (s.test) { repassa(S.school, k, !s.miss); if (Q) cua(!s.miss); else lessonDone(k, `${s.c.name}: ${baix(nomLinia(s.c, s.k))}`); } else apren(S.school, k); save(); return true; };
  fi(); linia(); if (!s.done) setTimeout(() => { if (L === s && s.t === t && S.view === 'linia') { s.i++; fi(); linia(); } }, 650);
}

/* ---------- Escola ---------- */
interface Aula { l: Llico; i: number; review: boolean; note: string; solved: string; tried: number[]; miss: boolean; res: (boolean | undefined)[]; counted: boolean }
let A: Aula | null = null;
export const inAula = () => !!A;
/** Bloc de l'última lliçó oberta: en tornar-hi continua desplegat. */
let bloc = '';
function openLlico(l: Llico, review = false) { bloc = l.id; A = { l, i: review ? l.fitxes.length : 0, review, note: '', solved: '', tried: [], miss: false, res: [], counted: false }; show('escola'); }
function escola() {
  if (A) return aula(); const n = LLICONS.filter(l => S.school[`l:${l.id}`]).length, s = seguent(S.school, weak.map(w => w.id));
  app.innerHTML = `<div class="wrap stackv" style="gap:28px"><div class="stackv"><h1>Escola</h1><p class="mut">Tot el joc en ${LLICONS.length} lliçons curtes. Primer la idea, després la trobes tu al tauler, i al final la practiques.</p><div><p class="small">${n} de ${LLICONS.length} lliçons fetes</p><div class="bar"><i style="width:${(n / LLICONS.length) * 100}%"></i></div></div>
  ${s ? `<button class="item plain say" data-x="llico:${s.l.id}"><span><b>${s.feble ? 'Recomanada per a tu' : n ? 'Continua' : 'Comença per aquí'}: ${esc(s.l.name)}</b><span class="mut">${s.feble ? 'Treballa un dels teus punts febles.' : esc(s.l.tag)}</span></span>${ICON.seg}</button>` : ''}</div>
  ${ESCOLA.map(b => `<details class="bloc" ${b.l.some(l => l.id === (bloc || s?.l.id)) ? 'open' : ''}><summary><span><h2>${esc(b.name)}</h2><span class="mut small">${b.l.filter(l => S.school[`l:${l.id}`]).length} de ${b.l.length} fetes</span></span>${ICON.seg}</summary><p class="mut">${esc(b.x)}</p><ul class="list panell">${b.l.map(l => { const r = S.school[`l:${l.id}`], f = l.proves[0]; return `<li><button class="item pic" data-x="llico:${l.id}">${thumb(posicio(f.pos).fen(), f.side ?? 'white', !!r)}<span><b>${esc(l.name)}</b><span class="mut">${esc(l.tag)}</span></span><span class="small">${r ? (r.box >= 3 ? 'Dominada' : 'Feta') : ''}</span></button></li>`; }).join('')}</ul></details>`).join('')}</div>`;
}
function aula() {
  const s = A!, { l } = s, nf = l.fitxes.length, total = nf + l.proves.length, f = l.fitxes[s.i], q = l.proves[s.i - nf]; let play: ((u: string) => void) | undefined, ms: any[] = [], body = '', row = '', g = posicio((f ?? q ?? l.fitxes[0]).pos), side = (f ?? q ?? l.fitxes[0]).side ?? 'white';
  if (f) { ms = shapes(f.marks ?? []); body = `<div class="say"><h3>${esc(f.t)}</h3><p>${esc(f.x)}</p></div>`; row = `<button data-x="passa">${s.i + 1 < nf ? 'Següent' : 'Ara et toca a tu'}</button>${s.i ? '<button class="alt" data-x="recula">Enrere</button>' : ''}`; }
  else if (q) {
    if (s.solved) { ms = shapes(q.marks ?? []); if (q.ok) g.move(s.solved); }
    body = `<div class="say" aria-live="polite">${s.solved ? `<h3 class="good">${q.ok ? cat(s.solved) : esc(s.solved)}</h3><p>${esc(q.why)}</p>` : `<p><b>${esc(q.q)}</b></p>${s.note ? `<p>${s.note}</p>` : ''}`}</div>${!s.solved && q.opts ? `<div class="stackv" style="gap:8px">${q.opts.map((o, i) => `<button class="alt" data-x="respon:${i}" ${s.tried.includes(i) ? 'disabled' : ''}>${esc(o)}</button>`).join('')}</div>` : ''}`;
    row = s.solved ? `<button data-x="passa">${s.i + 1 < total ? 'Següent' : s.review ? 'Continua' : 'Acaba la lliçó'}</button>` : q.ok ? '<button class="alt" data-x="solucioescola">Mostra la resposta</button>' : ''; if (!s.solved && q.ok) play = respon;
  } else {
    ms = shapes(l.fitxes[0].marks ?? []); const nx = seguent(S.school, weak.map(w => w.id)), prac = l.temes ? '<button data-x="practica">Practica-ho amb 5 problemes</button>' : '';
    body = `<div class="say"><h3>Queda’t amb això</h3><p>${esc(l.sum)}</p></div><p>${s.res.filter(Boolean).length} de ${l.proves.length} encertades a la primera. Tornarà al repàs d’aquí a uns dies.${s.counted ? ' Compta com a pràctica d’avui.' : ''}</p>`;
    row = `${prac}${l.final ? `<button class="${prac ? 'alt' : ''}" data-x="finalescola">Juga aquest final</button>` : ''}${l.joc ? '<button data-x="jocescola">Guanya aquesta posició</button>' : ''}${nx ? `<button class="alt" data-x="llico:${nx.l.id}">Lliçó següent</button>` : ''}${s.counted ? '<a class="btn alt" href="#avui">Continua el pla</a>' : ''}`;
  }
  app.innerHTML = `<div class="wrap two top"><div class="board" id="b"></div><div class="stackv">${barra()}<div>${s.review ? '' : `<p class="mut small">${s.i < total ? `Pas ${s.i + 1} de ${total}` : 'Lliçó acabada'}</p>`}<h1 style="font-size:calc(26px*var(--k))">${esc(l.name)}</h1></div>${body}<div class="row">${row}</div></div></div>`;
  const b = board($('#b'), g.fen(), { side, last: g.history({ verbose: true }).at(-1)?.lan, play, mark: q?.ok && s.solved ? [g.history({ verbose: true }).at(-1)!.to, true] : undefined }); if (ms.length) b.setAutoShapes(ms);
}
const encert = (t: string) => { const s = A!; s.solved = t; s.res[s.i - s.l.fitxes.length] = !s.miss; };
function respon(u: string) {
  const s = A!, q = s.l.proves[s.i - s.l.fitxes.length], m = posicio(q.pos).move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
  if (q.ok!.includes(m.san)) encert(m.san); else { s.miss = true; s.note = `<b>${cat(m.san)}</b> no és la que busquem. Torna-ho a provar.`; } aula();
}

queueMicrotask(() => {
  Object.assign(pantalles, { escola, repas, linia });
  Object.assign(X, {
    llico: (id: string) => { Q = null; openLlico(LLICONS.find(l => l.id === id)!); },
    passa: () => {
      const s = A!, k = `l:${s.l.id}`; s.i++; s.note = s.solved = ''; s.tried = []; s.miss = false;
      if (s.i === s.l.fitxes.length + s.l.proves.length) { const ok = s.res.every(Boolean); if (s.review) { repassa(S.school, k, ok); save(); A = null; if (Q) { cua(ok); Q.i++; return obreCua(); } } else { apren(S.school, k); save(); s.counted = lessonDone(k, s.l.name, 'escola'); } }
      render(); scrollTo(0, 0);
    },
    recula: () => { A!.i--; aula(); }, respon: (n: string) => { const s = A!, q = s.l.proves[s.i - s.l.fitxes.length]; if (+n === q.good) encert(q.opts![+n]); else { s.miss = true; s.tried.push(+n); s.note = 'No és aquesta. Torna-ho a provar.'; } aula(); },
    solucioescola: () => { const s = A!; s.miss = true; encert(s.l.proves[s.i - s.l.fitxes.length].ok![0]); aula(); },
    practica: () => { const t = A!.l.temes!; A = null; startTheme(t, 5); }, finalescola: () => { const f = A!.l.final!; X.final(f); }, jocescola: () => { const { joc, name, sum } = A!.l; startGame({ ...joc!, back: 'escola', title: name, tip: sum }); },
    llistaescola: () => { const q = Q; A = null; Q = null; show(q ? 'repas' : 'escola'); },
    linia: (a: string) => { Q = null; const [id, k] = a.split(':'); openLinia(CURSOS.find(c => c.id === id)!, +k, !!S.school[`v:${id}:${k}`]); },
    memoria: () => openLinia(L!.c, L!.k, true), ensenya: () => { L!.miss = true; L!.show = true; linia(); }, cua: () => { Q!.i++; L = null; obreCua(); },
    jugalinia: () => { const { c, k } = L!; startGame({ fen: fins(c, k, passos(c, k).length).fen(), side: c.side, back: 'formacio', title: c.name, tip: c.sum }); },
    /** Una de les línies que ja sap, a l'atzar: a la partida no tria la persona sinó el rival. */
    sorpresa: (id: string) => { const c = CURSOS.find(x => x.id === id)!, n = Array.from({ length: quantes(c) }, (_, k) => k).filter(k => S.school[`v:${id}:${k}`]), k = n[Math.floor(Math.random() * n.length)] ?? 0; startGame({ fen: fins(c, k, passos(c, k).length).fen(), side: c.side, back: 'formacio', title: `${c.name}: ${baix(nomLinia(c, k))}`, tip: c.sum }); },
    tornalinia: () => { const q = Q; Q = null; L = null; go(q ? 'repas' : 'formacio'); },
    repassa: () => { Q = { l: due().slice(0, 6), i: 0, res: [] }; obreCua(); },
  });
});
