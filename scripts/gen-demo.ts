// Genera partides d'exemple: el motor juga contra si mateix amb força reduïda.
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { Chess } from 'chess.js';
import { Engine } from '../src/engine.ts';
import { analyse, makeCards } from '../src/core.ts';
import type { Game, Color } from '../src/types.ts';
let seed = 7; const rnd = () => ((seed = (seed * 48271) % 2147483647) / 2147483647);
const start = () => {
  const p = spawn('node', ['node_modules/stockfish/bin/stockfish-19-lite-single.js']);
  const e = new Engine(s => p.stdin.write(s + '\n')); let buf = '';
  p.stdout.on('data', d => { buf += d; const i = buf.lastIndexOf('\n'); if (i >= 0) { e.feed(buf.slice(0, i)); buf = buf.slice(i + 1); } });
  p.stdin.write('uci\n'); return { e, p };
};
const BOOK: [string, string][] = [['Italian Game', 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6'], ['Sicilian Defense', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6'], ['Queens Gambit', 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7'], ['Caro Kann Defense', 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5']];
const { e, p } = start(); const games: Game[] = [], analyses = [], cards = []; let elo = 1180;
const N = 14;
for (let k = 0; k < N; k++) {
  const [opening, line] = BOOK[k % 4], c = new Chess(), color: Color = (k + (k >> 2)) % 2 ? 'black' : 'white';
  for (const s of line.split(' ')) c.move(s);
  while (!c.isGameOver() && c.history().length < 130) {
    const l = await e.evaluate(c.fen(), 4000, 4), w = c.turn() === 'w' ? 1 : -1, v = (x: any) => (x.mate !== undefined ? Math.sign(x.mate) * 2000 : x.cp) * w;
    if (c.history().length > 40 && Math.abs(v(l[0])) > 900 && rnd() < 0.15) break;
    const r = rnd(), pick = l[Math.min(l.length - 1, r < 0.62 ? 0 : r < 0.8 ? 1 : r < 0.91 ? 2 : 3)].pv[0];
    c.move({ from: pick.slice(0, 2), to: pick.slice(2, 4), promotion: pick[4] });
  }
  const last = (await (c.isGameOver() ? Promise.resolve([{ cp: 0, pv: [] }]) : e.evaluate(c.fen(), 20000, 1)))[0] as any;
  const whiteWins = c.isCheckmate() ? c.turn() === 'b' : c.isDraw() ? null : (last.mate ?? last.cp) > 0;
  const result = whiteWins === null ? 'draw' : whiteWins === (color === 'white') ? 'win' : 'loss';
  const clk = [600, 600]; const body = c.history().map((s, i) => { clk[i % 2] = Math.max(4, clk[i % 2] - Math.round(rnd() ** 3 * 45 + 1)); const t = clk[i % 2]; return `${i % 2 ? '' : i / 2 + 1 + '. '}${s} {[%clk 0:${String((t / 60) | 0).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}]}`; }).join(' ');
  const res = whiteWins === null ? '1/2-1/2' : whiteWins ? '1-0' : '0-1';
  elo += result === 'win' ? 8 : result === 'loss' ? -7 : 0;
  const g: Game = { id: `exemple-${k + 1}`, url: '', endTime: -(N - k) * 2 * 86400, timeClass: 'rapid', timeControl: '600', color, rating: elo, opp: `Rival d'exemple ${k + 1}`, oppRating: 1150 + Math.round(rnd() * 90), result, reason: c.isCheckmate() ? 'checkmated' : whiteWins === null ? 'agreed' : 'resigned', opening, pgn: `[White "a"]\n[Black "b"]\n[Result "${res}"]\n\n${body} ${res}` };
  const a = await analyse(g, e.evaluate); games.unshift(g); analyses.push(a); cards.push(...makeCards(g, a, '2000-01-01'));
  console.log(opening, color, result, c.history().length, a.mistakes.filter(m => m.sev !== 'imprecisio').map(m => m.kind).join(' '));
}
writeFileSync('src/demo.json', JSON.stringify({ games, analyses, cards })); console.log(cards.length, 'exercicis'); for (const x of cards.slice(0, 14)) console.log(x.fen, x.text); p.kill();
