import type { Line } from './types.ts';
/** Client UCI mínim: una cerca cada vegada. */
export class Engine {
  private lines: Line[] = []; private sign = 1; private done?: (l: Line[]) => void; private fail?: (e: Error) => void;
  private jobs: { urgent: boolean; run: () => Promise<unknown> }[] = []; private busy = false; private mpv = 1; private dead?: Error;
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
  /** Anàlisi de fons. */
  evaluate = (fen: string, nodes: number, multipv: number) => this.add(fen, nodes, multipv, false);
  /** El que la persona està esperant passa davant de l'anàlisi de fons. */
  urgent = (fen: string, nodes: number, multipv: number) => this.add(fen, nodes, multipv, true);
  private async pump() {
    if (this.busy) return; this.busy = true;
    for (let j; this.jobs.length;) { const i = this.jobs.findIndex(x => x.urgent); [j] = this.jobs.splice(Math.max(0, i), 1); await j.run(); }
    this.busy = false;
  }
  private add(fen: string, nodes: number, multipv: number, urgent: boolean): Promise<Line[]> {
    const run = () => new Promise<Line[]>((ok, ko) => {
      if (this.dead) return ko(this.dead);
      const t = setTimeout(() => this.crash(new Error('El motor no respon')), 60_000);
      this.lines = []; this.sign = fen.split(' ')[1] === 'w' ? 1 : -1;
      this.done = l => { clearTimeout(t); l.length ? ok(l) : ko(new Error('El motor no ha donat cap línia')); };
      this.fail = e => { clearTimeout(t); ko(e); };
      if (multipv !== this.mpv) { this.send(`setoption name MultiPV value ${multipv}`); this.mpv = multipv; }
      this.send(`position fen ${fen}`); this.send(`go nodes ${nodes} depth 50 movetime 10000`);
    });
    return new Promise((ok, ko) => { this.jobs.push({ urgent, run: () => run().then(ok, ko) }); this.pump(); });
  }
}
