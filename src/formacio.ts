import { Chess } from 'chess.js';
import { catalan, openings } from './core.ts';
import { path, thumb } from './aspecte.ts';
import { apren, domini } from './domini.ts';
import { LINIES } from './linies.ts';
import { courseOf, CURSOS, type Curs, type Mark } from './cursos.ts';
import { $, app, board, esc, go, kv, render, S, X } from './main.ts';
import { devs, filaDesvio, lessonDone, pantalles, startGame } from './pantalles.ts';
import { nom } from './noms.ts';
import type { Deviation } from './obertures.ts';

const PARTS = ['Idea', 'Jugades', 'Pla', 'Alerta', 'Repte'];
interface Lesson { c: Curs; part: number; i: number; note: string; show: boolean; tried: number[]; solved: string; ok: number; missed: boolean; t: number; counted?: boolean }
let C: Lesson | null = null, tick = 0;
let F: Curs | null = null;
export const inLesson = () => !!C || !!F;
const cat = (s: string) => esc(catalan(s)), own = (c: Curs, i: number) => i % 2 === (c.side === 'white' ? 0 : 1);
const at = (sans: string[]) => { const c = new Chess(); for (const s of sans) c.move(s); return c; };
const upTo = (c: Curs, n: number) => at(c.steps.slice(0, n).map(s => s[0]));
const shapes = (m: Mark[], brush = 'green') => m.map(x => (x.length > 2 ? { orig: x.slice(0, 2), dest: x.slice(2, 4), brush } : { orig: x, brush })) as any[];

/* ---------- Llista ---------- */
const cursDe = (d: Deviation) => { const g = S.games.find(x => x.id === d.game); return g && courseOf(g); };
/** Els errors d'obertura de les partides pròpies, per lliçó. */
function desvios(l: Deviation[]) { const m = new Map<string, Deviation[]>(); for (const d of l) { const c = cursDe(d); if (c) m.set(c.id, [...(m.get(c.id) ?? []), d]); } return m; }
function list() {
  const n = new Map<Curs, { n: number; pts: number }>();
  for (const g of S.games) { const c = courseOf(g); if (c) { const o = n.get(c) ?? { n: 0, pts: 0 }; o.n++; o.pts += g.result === 'win' ? 1 : g.result === 'draw' ? 0.5 : 0; n.set(c, o); } }
  const D = devs(), de = desvios(D), sol = D.filter(d => !cursDe(d));
  const mine = [...n].sort((a, b) => b[1].n - a[1].n).map(x => x[0]), rest = CURSOS.filter(c => !n.has(c));
  const row = (c: Curs) => { const p = n.get(c), d = domini(S.school, c, !!S.courses[c.id]); return `<li><button class="item pic" data-x="obre:${c.id}">${thumb(upTo(c, c.steps.length).fen(), c.side, d.sap === d.n)}<span><b>${esc(c.name)}</b><span class="mut">${esc(c.tag)}${p ? `. ${p.n} ${p.n === 1 ? 'partida' : 'partides'}${p.n >= 5 ? `, ${Math.round((p.pts / p.n) * 100)} % dels punts` : ''}` : ''}${de.get(c.id)?.length ? `. <b>${de.get(c.id)!.length === 1 ? '1 error' : `${de.get(c.id)!.length} errors`} per corregir</b>` : ''}</span></span><span class="small">${d.nom ? `<b class="good">${d.nom}</b><br>` : ''}${c.side === 'white' ? 'Blanques' : 'Negres'}</span></button></li>`; };
  const block = (t: string, l: Curs[]) => (l.length ? `<section class="stackv" style="gap:2px"><h2>${t}</h2><ul class="list panell">${l.map(row).join('')}</ul></section>` : '');
  app.innerHTML = `<div class="wrap stackv" style="gap:28px"><div class="stackv"><h1>Obertures</h1><p class="mut">Cada obertura té la seva idea, les respostes més habituals del rival i el pla del mig joc. Per començar en tens prou amb una de blanques i dues de negres: una contra e4 i una contra d4.</p></div>${block('Les que jugues', mine)}${sol.length ? `<section class="stackv" style="gap:2px"><h2>Errors en altres obertures</h2><p class="mut">No tenen lliçó per al color que portaves, però pots practicar la posició on et desvies.</p><ul class="list panell">${sol.slice(0, 6).map(d => filaDesvio(d, `${esc(nom(d.opening))}, amb ${d.color === 'white' ? 'blanques' : 'negres'}. `)).join('')}</ul></section>` : ''}${block(mine.length ? 'Més amb blanques' : 'Amb blanques', rest.filter(c => c.side === 'white'))}${block(mine.length ? 'Més amb negres' : 'Amb negres', rest.filter(c => c.side === 'black'))}${S.games.length ? `<details><summary>Resultats de cada obertura</summary><div class="scroll panell taula"><table><thead><tr><th>Obertura</th><th>Color</th><th>Partides</th><th>Punts</th></tr></thead><tbody>${openings(S.games).slice(0, 10).map(o => `<tr><td>${esc(nom(o.name))}</td><td>${o.color === 'white' ? 'Blanques' : 'Negres'}</td><td class="num">${o.n}</td><td class="num">${o.n < 5 ? '–' : `${Math.round(o.score * 100)} %`}</td></tr>`).join('')}</tbody></table></div><p class="mut small">Amb menys de 5 partides no dono percentatge: diria poca cosa.</p></details>` : ''}</div>`;
}

/* ---------- Lliçó ---------- */
const open = (c: Curs, part = 0) => { C = { c, part, i: 0, note: '', show: false, tried: [], solved: '', ok: 0, missed: false, t: ++tick }; if (part === 1 && !own(c, 0)) C.i = 1; };
function lesson() {
  const s = C!, { c } = s; let fen = '', last: string | undefined, marks: any[] = [], play: ((u: string) => void) | undefined, body = '', row = '';
  const next = (t: string, a = 'seg') => `<button data-x="${a}">${t}</button>`, back = '<button class="alt" data-x="enrere">Enrere</button>';
  if (s.part === 0) {
    fen = upTo(c, c.view ?? c.steps.length).fen(); marks = shapes(c.marks);
    body = `<h1 style="font-size:calc(30px*var(--k))">${esc(c.name)}</h1><div class="say"><p>${esc(c.idea)}</p></div><p><b>Què busques.</b> ${esc(c.goal)}</p><p><b>Com es juga.</b> ${esc(c.style)}</p>`; row = next('Comença a jugar-la');
  } else if (s.part === 1) {
    const g = upTo(c, s.i), h = g.history({ verbose: true }), end = s.i >= c.steps.length, mine = !end && own(c, s.i), ask = mine ? c.steps[s.i][2] : '';
    fen = g.fen(); last = h.at(-1)?.lan;
    // El comentari de la teva jugada i el de la resposta es llegeixen junts.
    const a = own(c, s.i - 1) ? s.i - 1 : s.i - 2, say = (k: number) => (k >= 0 && k < s.i ? `<p><b class="${own(c, k) ? 'good' : ''}">${own(c, k) ? '' : 'El rival: '}${cat(c.steps[k][0])}.</b> ${esc(c.steps[k][1])}</p>` : '');
    body = `<div class="say" aria-live="polite">${s.note ? `<p>${s.note}</p>` : say(a) + (a + 1 < s.i ? say(a + 1) : '')}${mine ? `<p><b>Et toca.</b> ${esc(ask ?? '')}</p>` : end ? '<p><b>Ja tens la posició bàsica.</b> Ara, què s’hi fa?</p>' : ''}</div>`;
    row = (end ? next('Mira el pla') : mine ? '<button class="alt" data-x="mostra">Mostra-me-la</button>' : '') + (s.i > (own(c, 0) ? 0 : 1) ? back : '');
    if (mine) { play = move; if (s.show) { const m = g.move(c.steps[s.i][0]); marks = shapes([m.lan]); } }
  } else if (s.part < 4) {
    const l = s.part === 2 ? c.plans : c.care, extra = s.part === 3 && s.i === l.length, p = l[s.i]; fen = upTo(c, p?.view ?? c.steps.length).fen(); if (p) marks = shapes(p.marks, s.part === 2 ? 'green' : 'red');
    body = `<div class="say" aria-live="polite">${extra ? `<h3>Si el rival fa una altra cosa</h3>${c.others.map(([t, x]) => `<p><b>${esc(t)}.</b> ${esc(x)}</p>`).join('')}` : `<p class="small mut">${s.part === 2 ? 'El teu pla' : 'Vigila'}, ${s.i + 1} de ${l.length}</p><h3>${esc(p.t)}</h3><p>${esc(p.x)}</p>`}</div>`;
    row = next(s.i + 1 < l.length + (s.part === 3 ? 1 : 0) ? 'Següent' : s.part === 2 ? 'Amb què he de vigilar?' : 'Fes el repte') + (s.i ? back : '');
  } else if (s.i < c.quiz.length) {
    const q = c.quiz[s.i], g = at(q.line.split(' ')); if (s.solved && q.ok) g.move(s.solved); fen = g.fen(); last = g.history({ verbose: true }).at(-1)?.lan; if (s.solved) marks = shapes(q.marks ?? []);
    body = `<div class="say" aria-live="polite"><p class="small mut">Repte ${s.i + 1} de ${c.quiz.length}</p>${s.solved ? `<h3 class="good">${q.ok ? cat(s.solved) : esc(s.solved)}</h3><p>${esc(q.why)}</p>` : `<p><b>${esc(q.q)}</b></p>${s.note ? `<p>${s.note}</p>` : ''}`}</div>${!s.solved && q.opts ? `<div class="stackv" style="gap:8px">${q.opts.map((o, i) => `<button class="alt" data-x="tria:${i}" ${s.tried.includes(i) ? 'disabled' : ''}>${esc(o)}</button>`).join('')}</div>` : ''}`;
    row = s.solved ? next(s.i + 1 < c.quiz.length ? 'Següent' : 'Acaba la lliçó') : q.ok ? '<button class="alt" data-x="mostra">Mostra la resposta</button>' : ''; if (!s.solved && q.ok) play = answer;
  } else {
    fen = upTo(c, c.view ?? c.steps.length).fen(); marks = shapes(c.marks); const dv = devs().some(d => { const g = S.games.find(x => x.id === d.game); return g && courseOf(g) === c; });
    body = `<h1 style="font-size:calc(30px*var(--k))">Ja saps què busques</h1><div class="say"><h3>${esc(c.name)} en una frase</h3><p>${esc(c.sum)}</p></div><p>${s.ok} de ${c.quiz.length} reptes encertats a la primera.${s.counted ? ' Compta com a pràctica d’avui.' : ''}</p>`;
    row = `${s.counted ? '<a class="btn" href="#avui">Continua el pla</a>' : ''}<button ${s.counted ? 'class="alt"' : ''} data-x="provala">Juga-la contra el motor</button>${dv ? '<button class="alt" data-x="tornaobertura">Practica on et desvies</button>' : ''}<button class="alt" data-x="tornaobertura">Segueix amb les variants</button>`;
  }
  app.innerHTML = `<div class="wrap two top"><div class="board" id="b"></div><div class="stackv">${body}<div class="row">${row}</div><div class="moments parts" role="group" aria-label="Parts de la lliçó">${PARTS.map((p, i) => `<button data-x="apartat:${i}" aria-pressed="${i === s.part}">${p}</button>`).join('')}</div></div></div>`;
  const b = board($('#b'), fen, { side: c.side, last, play }); if (marks.length) b.setAutoShapes(marks);
}
const alive = (s: Lesson, t: number) => C === s && s.t === t && S.view === 'formacio';
function move(u: string) {
  const s = C!, { c } = s, g = upTo(c, s.i), m = g.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
  if (m.san !== c.steps[s.i][0]) { s.note = `<b>${cat(m.san)}</b> no és la jugada d’aquesta lliçó. Mira la fletxa i torna-ho a provar.`; s.show = true; return lesson(); }
  s.i++; s.note = ''; s.show = false; const t = s.t = ++tick; lesson();
  if (s.i < c.steps.length) setTimeout(() => { if (alive(s, t)) { s.i++; lesson(); } }, 700);
}
function answer(u: string) {
  const s = C!, q = s.c.quiz[s.i], m = at(q.line.split(' ')).move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
  if (q.ok!.includes(m.san)) { s.solved = m.san; if (!s.missed) s.ok++; } else { s.missed = true; s.note = `<b>${cat(m.san)}</b> no és la que busquem aquí. Pensa en la idea de l’obertura i torna-ho a provar.`; }
  lesson();
}
/** Tot el que hi ha per aprendre d'una obertura, per ordre. */
function fitxa() {
  const c = F!, dv = desvios(devs()).get(c.id) ?? [], d = domini(S.school, c, !!S.courses[c.id]), e = LINIES[c.id], st = (k: number) => { const r = S.school[`v:${c.id}:${k}`]; return r ? (r.box >= 3 ? 'Dominada' : 'Apresa') : !k && S.courses[c.id] ? 'Apresa' : ''; };
  const row = (attr: string, on: boolean, t: string, x: string, r = '') => `<li><button class="item" ${attr}><span class="tick ${on ? 'on' : ''}">${on ? '✓' : ''}</span><span><b>${esc(t)}</b><span class="mut">${esc(x)}</span></span><span class="small">${r}</span></button></li>`;
  app.innerHTML = `<div class="wrap two top lliure"><div class="board" id="b"></div><div class="stackv"><div><h1>${esc(c.name)}</h1><p class="mut">${c.side === 'white' ? 'Amb blanques' : 'Amb negres'} · ${esc(c.tag)}</p></div><div><div style="max-width:220px">${path(d.sap, d.n)}</div><p class="small" style="margin-top:6px">${d.fort === d.n ? 'La domines: recordes totes les línies després de dies.' : d.sap === d.n ? `Ja la coneixes tota. En domines ${d.fort} de ${d.n}: el repàs farà la resta.` : `${d.sap} de ${d.n} línies apreses.`}</p></div>
  ${dv.length ? `<section class="stackv" style="gap:2px"><h2>On et desvies tu</h2><p class="mut small">Surt de les teves partides. Practica cada posició fins que la jugada bona et surti sola.</p><ul class="list panell">${dv.slice(0, 5).map(d => filaDesvio(d)).join('')}</ul></section><h2>La lliçó</h2>` : ''}
  <ul class="list panell">${row(`data-x="curs:${c.id}"`, !!S.courses[c.id], 'La idea i la línia principal', 'Què busques, com es juga i què has de vigilar', st(0))}${e.l.map((l, i) => row(`data-x="linia:${c.id}:${i + 1}"`, !!st(i + 1), l.t, l.x, st(i + 1))).join('')}</ul>
  ${d.sap ? `<div class="row"><button data-x="sorpresa:${c.id}">Partida de pràctica</button></div><p class="mut small">Comença en una de les línies que ja saps, a l’atzar, i continues contra el motor.</p>` : ''}
  <h2>I després de l’obertura?</h2><div class="say"><p><b>On ataques.</b> ${esc(e.mig.atac)}</p><p><b>Quins canvis et convenen.</b> ${esc(e.mig.canvis)}</p><p><b>Quin final t’espera.</b> ${esc(e.mig.final)}</p></div></div></div>`;
  board($('#b'), upTo(c, c.steps.length).fen(), { side: c.side });
}
function formacio() { if (C) lesson(); else if (F) fitxa(); else list(); }

queueMicrotask(() => {
  pantalles.formacio = formacio;
  Object.assign(X, {
    obre: (id: string) => { C = null; F = CURSOS.find(c => c.id === id)!; if (S.view === 'formacio') { formacio(); scrollTo(0, 0); } else go('formacio'); },
    tornaobertura: () => { if (C) { F = C.c; C = null; } else F = null; S.view === 'formacio' ? render() : go('formacio'); scrollTo(0, 0); },
    llicons: () => { F = C = null; go('formacio'); formacio(); scrollTo(0, 0); },
    curs: (id: string) => { open(F = CURSOS.find(c => c.id === id)!); if (S.view === 'formacio') lesson(); else go('formacio'); scrollTo(0, 0); },
    apartat: (n: string) => { open(C!.c, +n); lesson(); },
    mostra: () => { const s = C!; if (s.part === 1) s.show = true; else { s.missed = true; s.solved = s.c.quiz[s.i].ok![0]; } lesson(); },
    tria: (n: string) => { const s = C!, q = s.c.quiz[s.i]; if (+n === q.good) { s.solved = q.opts![+n]; if (!s.missed) s.ok++; } else { s.missed = true; s.tried.push(+n); s.note = 'No és aquesta. Torna-ho a provar.'; } lesson(); },
    seg: () => {
      const s = C!, { c } = s, n = s.part === 2 ? c.plans.length : s.part === 3 ? c.care.length + 1 : s.part === 4 ? c.quiz.length + 1 : 0;
      if (s.i + 1 < n) { s.i++; s.note = s.solved = ''; s.tried = []; s.missed = false; if (s.part === 4 && s.i === c.quiz.length) { S.courses[c.id] = (S.courses[c.id] ?? 0) + 1; kv('cursos', S.courses); apren(S.school, `v:${c.id}:0`); kv('escola', S.school); s.counted = lessonDone(c.id, c.name); } } else open(c, s.part + 1);
      lesson(); scrollTo(0, 0);
    },
    enrere: () => { const s = C!; s.t = ++tick; s.note = ''; s.show = false; if (s.part === 1) { let i = s.i - 1; while (i > 0 && !own(s.c, i)) i--; s.i = own(s.c, i) ? i : i + 1; } else s.i--; lesson(); },
    provala: () => { const { c } = C!; startGame({ fen: upTo(c, c.steps.length).fen(), side: c.side, back: 'formacio', title: c.name, tip: c.sum }); },
  });
});
