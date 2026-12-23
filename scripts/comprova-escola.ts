// Comprova amb el motor l'escola i les variants: node scripts/comprova-escola.ts
import { spawn } from 'node:child_process';
import { Chess } from 'chess.js';
import { Engine } from '../src/engine.ts';
import { CURSOS } from '../src/cursos.ts';
import { LLICONS } from '../src/escola.ts';
import { jugades, LINIES } from '../src/linies.ts';
import { winPct } from '../src/core.ts';
import type { Line } from '../src/types.ts';
const set = (p: string) => { if (p.includes('/')) return new Chess(p); const c = new Chess(); for (const s of p.split(' ').filter(Boolean)) c.move(s); return c; };
const jobs: (() => Promise<void>)[] = [], only = process.argv[2]; let ev: ((f: string) => Promise<Line[]>)[] = [];
const work: ((e: (f: string) => Promise<Line[]>) => Promise<void>)[] = [], v = (l: Line, w: boolean) => (w ? winPct(l) : 100 - winPct(l));
if (only !== 'linies') for (const l of LLICONS) work.push(async e => { const out: string[] = [];
  for (const f of l.fitxes) { if (!f.pos) continue; try { const c = set(f.pos), ls = await e(c.fen()); out.push(`  fitxa ${f.t}: ${ls.slice(0, 2).map(x => new Chess(c.fen()).move(x.pv[0]).san + ' ' + v(x, c.turn() === 'w').toFixed(0)).join(', ')}`); } catch (x) { out.push(`  !! ${f.t} ${(x as Error).message}`); } }
  for (const p of l.proves) { try { const c = set(p.pos), w = c.turn() === 'w', ls = await e(c.fen()), n = ls.map(x => new Chess(c.fen()).move(x.pv[0]).san), s = ls.map(x => v(x, w)), txt = n.map((a, i) => a + ' ' + s[i].toFixed(0)).join(', '); if (p.ok) { for (const o of p.ok) { new Chess(c.fen()).move(o); const i = n.indexOf(o); if (i < 0 || s[0] - s[i] > 7) out.push(`  !! ${o} no és bona`); } n.forEach((a, i) => { if (s[0] - s[i] < 4 && !p.ok!.includes(a)) out.push(`  ?? també ${a}`); }); } out.push(`  ${p.ok ?? 'opcions'}: ${txt}`); } catch (x) { out.push(`  !! ${p.q} ${(x as Error).message}`); } }
  console.log(l.id + '\n' + out.join('\n')); });
if (only !== 'escola') for (const k of CURSOS) for (const l of LINIES[k.id].l) work.push(async e => { const c = new Chess(), out: string[] = [];
  try { for (const [san] of jugades(l)) { const w = c.turn() === 'w', own = w === (k.side === 'white'), f = c.fen(), ls = await e(f), m = c.move(san), i = ls.findIndex(x => x.pv[0] === m.lan), g = i >= 0 ? v(ls[i], w) : v((await e(c.fen()))[0], w), d = v(ls[0], w) - g; if (d > (own ? 4 : 8)) out.push(`  ${own ? 'PRÒPIA' : 'rival'} ${san} perd ${d.toFixed(1)} (millor ${new Chess(f).move(ls[0].pv[0]).san})`); } out.push(`  acaba ${v((await e(c.fen()))[0], k.side === 'white').toFixed(0)}`); } catch (x) { out.push('  !! ' + (x as Error).message); }
  console.log(`${k.id}: ${l.t}\n${out.join('\n')}`); });
await Promise.all([0, 1, 2, 3].map(async () => {
  const p = spawn('node', ['node_modules/stockfish/bin/stockfish-19-single.js']), e = new Engine(s => p.stdin.write(s + '\n')); let b = '';
  p.stdout.on('data', d => { b += d; const i = b.lastIndexOf('\n'); if (i >= 0) { e.feed(b.slice(0, i)); b = b.slice(i + 1); } }); p.stdin.write('uci\n');
  for (let j; (j = work.shift());) await j(f => e.evaluate(f, 80_000, 4)); p.kill();
}));
