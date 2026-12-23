// Comprova que cada final té el resultat promès: node scripts/comprova-finals.ts
import { spawn } from 'node:child_process';
import { Engine } from '../src/engine.ts';
import { FINALS } from '../src/finals.ts';
const only = process.argv.slice(2); // opcional: ids concrets
await Promise.all([0, 1, 2].map(async w => {
  const p = spawn('node', ['node_modules/stockfish/bin/stockfish-19-single.js']), e = new Engine(s => p.stdin.write(s + '\n')); let b = '';
  p.stdout.on('data', d => { b += d; const i = b.lastIndexOf('\n'); if (i >= 0) { e.feed(b.slice(0, i)); b = b.slice(i + 1); } }); p.stdin.write('uci\n');
  for (let i = w; i < FINALS.length; i += 3) { const f = FINALS[i]; if (only.length && !only.includes(f.id)) continue; const l = (await e.evaluate(f.fen, 300_000, 1))[0], good = f.goal === 'taules' ? l.cp !== undefined && Math.abs(l.cp) < 40 : (l.mate ?? 0) > 0 || (l.cp ?? 0) > 300; console.log(good ? 'bé ' : 'MAL', f.id, l.mate !== undefined ? `mat ${l.mate}` : l.cp); }
  p.kill();
}));
