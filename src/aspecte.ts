/** Peces del tauler com a llenguatge visual: miniatures, progrés, colors i sons. */
export type Tema = 'auto' | 'clar' | 'fosc'; export type Tauler = 'granat' | 'fusta' | 'verd' | 'blau';
export const TEMES: Record<Tema, string> = { auto: 'Com el mòbil', clar: 'Clar', fosc: 'Fosc' };
export const TAULERS: Record<Tauler, string> = { granat: 'Granat', fusta: 'Fusta', verd: 'Verd', blau: 'Blau' };
const KEY = 'entrenadora-aspecte', ls = { get() { try { return JSON.parse(localStorage.getItem(KEY) ?? '{}'); } catch { return {}; } }, set(v: object) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* sense espai */ } } };
let sound = false;
export function look(p: { theme?: Tema; board?: Tauler; sound?: boolean }) {
  const r = document.documentElement, th = p.theme ?? 'auto'; if (th === 'auto') delete r.dataset.theme; else r.dataset.theme = th === 'clar' ? 'light' : 'dark';
  r.dataset.board = p.board ?? 'granat'; sound = !!p.sound; ls.set({ theme: th, board: r.dataset.board });
  document.querySelectorAll<HTMLMetaElement>('meta[name=theme-color]').forEach(m => { m.content = th === 'clar' || (th === 'auto' && m.media.includes('light')) ? '#6b1a27' : '#47121c'; });
}
/** Abans de saber qui és la persona, perquè la pantalla no canviï de color en obrir-se. */
look(ls.get());

/* ---------- Peces i miniatures ---------- */
const NAME: Record<string, string> = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
export const piece = (t: string, white = true) => `<span class="cg-wrap pc" aria-hidden="true"><piece class="${NAME[t]} ${white ? 'white' : 'black'}"></piece></span>`;
/** Tauler petit fet només amb HTML: se'n poden pintar molts sense alentir la pantalla. */
export function thumb(fen: string, side: 'white' | 'black', done = false) {
  let s = ''; fen.split(' ')[0].split('/').forEach((row, y) => { let x = 0; for (const c of row) { if (c > '0' && c < '9') { x += +c; continue; } const a = side === 'white' ? x : 7 - x, b = side === 'white' ? y : 7 - y; s += `<piece class="${NAME[c.toLowerCase()]} ${c < 'a' ? 'white' : 'black'}" style="left:${a * 12.5}%;top:${b * 12.5}%"></piece>`; x++; } });
  return `<span class="cg-wrap mini-t${s.split('<piece').length < 8 ? ' pocs' : ''}" aria-hidden="true">${s}${done ? '<i>✓</i>' : ''}</span>`;
}
/** Una fila de caselles: el peó avança amb cada exercici i, quan s'acaba, corona. */
export function path(done: number, total: number) {
  if (!total) return ''; const d = Math.min(done, total), at = Math.min(d, total - 1);
  return `<div class="path" role="img" aria-label="${d} de ${total} fets">${Array.from({ length: total }, (_, i) => `<span class="${i < d ? 'on' : ''}">${i === at ? piece(d === total ? 'q' : 'p') : ''}</span>`).join('')}</div>`;
}
/** Resultat de cada exercici de la sessió. */
export const marks = (res: (boolean | undefined)[], total: number, now: number) => `<div class="marks" aria-hidden="true">${Array.from({ length: total }, (_, i) => `<i class="${res[i] === undefined ? '' : res[i] ? 'be' : 'mal'}${i === now ? ' ara' : ''}">${res[i] === undefined ? '' : res[i] ? '✓' : '✗'}</i>`).join('')}</div>`;
export function lastWeek(days: string[], today: string) {
  const set = new Set(days), n = ['dg', 'dl', 'dt', 'dc', 'dj', 'dv', 'ds'], l = Array.from({ length: 7 }, (_, i) => { const d = new Date(today + 'T12:00Z'); d.setUTCDate(d.getUTCDate() - 6 + i); return { k: d.toISOString().slice(0, 10), n: n[d.getUTCDay()] }; });
  return `<div class="week" role="img" aria-label="${l.filter(x => set.has(x.k)).length} dies entrenats dels últims 7">${l.map(x => `<span class="${set.has(x.k) ? 'on' : ''}${x.k === today ? ' ara' : ''}"><i>${set.has(x.k) ? '✓' : ''}</i>${x.n}</span>`).join('')}</div>`;
}
const svg = (d: string) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
export const ICON: Record<string, string> = {
  avui: svg('<rect x="4" y="5.5" width="16" height="14.5" rx="2.5"/><path d="M8 3v4M16 3v4M8.5 13.5l2.5 2.5 4.5-5"/>'),
  entrena: svg('<rect x="4" y="4" width="16" height="16" rx="2.5"/><path class="f" d="M4 6.5A2.5 2.5 0 0 1 6.5 4H12v8H4zM12 12h8v5.5a2.5 2.5 0 0 1-2.5 2.5H12z"/>'),
  partides: svg('<path d="M9 6.5h11M9 12h11M9 17.5h11M4.5 6.5h.01M4.5 12h.01M4.5 17.5h.01"/>'),
  diagnostic: svg('<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5 5"/>'),
  progres: svg('<path d="M4 19h16M5 14.5l4.5-5 4 3.5L20 5.5"/>'),
  seg: svg('<path d="M9 5l7 7-7 7"/>'),
  ant: svg('<path d="M15 5l-7 7 7 7"/>'),
  ajusta: svg('<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.6"/><circle cx="8" cy="17" r="2.6"/>'),
};

/* ---------- Sons ---------- */
let ac: AudioContext | null = null;
document.addEventListener('pointerup', () => { if (sound) { try { ac ??= new AudioContext(); if (ac.state !== 'running') ac.resume().catch(() => {}); } catch { /* sense àudio */ } } }, true);
function tone(f: number, at: number, len: number, vol: number, type: OscillatorType = 'sine') {
  if (!ac) return; const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (type === 'triangle') o.frequency.exponentialRampToValueAtTime(f / 2.2, t + len);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + len);
}
export function play(k: 'mou' | 'captura' | 'be' | 'mal') {
  if (!sound || !ac) return; if (k === 'mou') tone(320, 0, .07, .35, 'triangle'); else if (k === 'captura') { tone(420, 0, .06, .4, 'triangle'); tone(230, .03, .09, .4, 'triangle'); } else if (k === 'be') { tone(660, .05, .16, .14); tone(990, .15, .26, .14); } else tone(170, .04, .22, .25);
}
/** Caselles que canvien entre dues posicions; serveix per saber si és una jugada i es pot animar. */
export function changed(a: string, b: string) {
  const x = (f: string) => f.split(' ')[0].replace(/\d/g, n => '.'.repeat(+n)).replace(/\//g, ''), p = x(a), q = x(b); let n = 0; for (let i = 0; i < 64; i++) if (p[i] !== q[i]) n++; return n;
}

/** Logotip: la G de Gàmbit amb una corona a dins. */
export const LOGO = `<svg class="logo" viewBox="60 60 392 392" aria-hidden="true"><path class="g" fill="none" stroke="#fbeee3" stroke-width="54" stroke-linejoin="round" d="M381.6 150.6A164 164 0 1 0 420 262H362"/><path class="c" fill="#f2b04c" stroke="#f2b04c" stroke-width="8" stroke-linejoin="round" d="M200 298l-20-84 42 32 34-60 34 60 42-32-20 84zM200 320h112v18H200z"/></svg>`;
