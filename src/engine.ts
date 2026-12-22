import type { Line } from './types.ts';
/** Client UCI mínim: una cerca cada vegada. */
export class Engine {
  private lines: Line[] = []; private sign = 1; private done?: (l: Line[]) => void; private fail?: (e: Error) => void;
  private queue: Promise<unknown> = Promise.resolve(); private mpv = 1; private dead?: Error;
  private send: (s: string) => void;
  constructor(send: (s: string) => void) { this.send = send; }
  crash(e: Error) { this.dead = e; this.fail?.(e); }
  feed(text: string) {
    for (const s of text.split('\n')) {
      if (s.startsWith('bestmove')) { const d = this.done; this.done = undefined; d?.(this.lines.filter(Boolean)); continue; }
      const m = s.match(/ multipv (\d+) score (cp|mate) (-?\d+)( upperbound| lowerbound)?.* pv (.+)/);
      if (!m || (m[4] && this.lines[+m[1] - 1])) continue;
      const v = +m[3] * this.sign;
      this.lines[+m[1] - 1] = { ...(m[2] === 'cp' ? { cp: v } : { mate: v }), pv: m[5].trim().split(' ') };
    }
  }
  evaluate = (fen: string, nodes: number, multipv: number): Promise<Line[]> => {
    const run = () => new Promise<Line[]>((ok, ko) => {
      if (this.dead) return ko(this.dead);
      const t = setTimeout(() => this.crash(new Error('El motor no respon')), 60_000);
      this.lines = []; this.sign = fen.split(' ')[1] === 'w' ? 1 : -1;
      this.done = l => { clearTimeout(t); l.length ? ok(l) : ko(new Error('El motor no ha donat cap línia')); };
      this.fail = e => { clearTimeout(t); ko(e); };
      if (multipv !== this.mpv) { this.send(`setoption name MultiPV value ${multipv}`); this.mpv = multipv; }
      this.send(`position fen ${fen}`); this.send(`go nodes ${nodes}`);
    });
    const r = this.queue.then(run, run); this.queue = r.catch(() => {}); return r;
  };
}
