// Comprova amb el motor que cap lliçó ensenyi una jugada dolenta: node scripts/comprova-cursos.ts [id…]
import { spawn } from 'node:child_process';
import { Chess } from 'chess.js';
import { Engine } from '../src/engine.ts';
import { CURSOS } from '../src/cursos.ts';
import { winPct } from '../src/core.ts';
import type { Line } from '../src/types.ts';
const only = process.argv.slice(2), list = CURSOS.filter(c => !only.length || only.includes(c.id)), seen = new Map<string, Promise<Line[]>>();
await Promise.all([0, 1, 2, 3].map(async w => {
  const p = spawn('node', ['node_modules/stockfish/bin/stockfish-19-single.js']), e = new Engine(s => p.stdin.write(s + '\n')); let b = '';
  p.stdout.on('data', d => { b += d; const i = b.lastIndexOf('\n'); if (i >= 0) { e.feed(b.slice(0, i)); b = b.slice(i + 1); } }); p.stdin.write('uci\n');
  const ev = (f: string) => { if (!seen.has(f)) seen.set(f, e.evaluate(f, 250_000, 4)); return seen.get(f)!; };
  for (let i = w; i < list.length; i += 4) {
    const k = list[i], out: string[] = [], view = (l: Line, white: boolean) => (white ? winPct(l) : 100 - winPct(l));
    const c = new Chess();
    for (const [san] of k.steps) {
      const white = c.turn() === 'w', own = white === (k.side === 'white'), f = c.fen(), ls = await ev(f), m = c.move(san), at = ls.findIndex(l => l.pv[0] === m.lan), got = at >= 0 ? view(ls[at], white) : view((await ev(c.fen()))[0], white), loss = view(ls[0], white) - got;
      if (loss > (own ? 5 : 8)) out.push(`  ${own ? 'PRÒPIA' : 'rival'} ${san}: perd ${loss.toFixed(1)} (millor ${new Chess(f).move({ from: ls[0].pv[0].slice(0, 2), to: ls[0].pv[0].slice(2, 4) }).san})`);
    }
    const end = view((await ev(c.fen()))[0], k.side === 'white');
    for (const q of k.quiz.filter(q => q.ok)) {
      const x = new Chess(); for (const s of q.line.split(' ')) x.move(s); const ls = await ev(x.fen()), white = x.turn() === 'w', v = ls.map(l => view(l, white)), names = ls.map(l => new Chess(x.fen()).move({ from: l.pv[0].slice(0, 2), to: l.pv[0].slice(2, 4), promotion: l.pv[0][4] }).san);
      for (const s of q.ok!) { let g = v[names.indexOf(s)]; if (g === undefined) { const y = new Chess(x.fen()); y.move(s); g = view((await ev(y.fen()))[0], white); } if (v[0] - g > 5) out.push(`  REPTE ${s} perd ${(v[0] - g).toFixed(1)}`); }
      const extra = names.filter((n, j) => v[0] - v[j] < 3 && !q.ok!.includes(n)); out.push(`  repte ${q.ok}: ${names.map((n, j) => n + ' ' + v[j].toFixed(0)).join(', ')}${extra.length ? '  també: ' + extra : ''}`);
    }
    console.log(`${k.id}: acaba ${end.toFixed(0)} %\n${out.join('\n')}`);
  }
  p.kill();
}));
