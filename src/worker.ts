import js from '../node_modules/stockfish/bin/stockfish-19-lite-single.js?raw';
import wasm from '../node_modules/stockfish/bin/stockfish-19-lite-single.wasm?url';
import { Engine } from './engine.ts';
/** El motor va incrustat a la pàgina: no baixa res de fora. */
export function startEngine(): Engine {
  const b64 = wasm.slice(wasm.indexOf(',') + 1);
  const pre = `const B=Uint8Array.from(atob("${b64}"),c=>c.charCodeAt(0));self.fetch=async()=>new Response(B,{headers:{"content-type":"application/wasm"}});\n`;
  const url = URL.createObjectURL(new Blob([pre, js], { type: 'text/javascript' })), w = new Worker(url), e = new Engine(s => w.postMessage(s));
  w.onmessage = m => typeof m.data === 'string' && e.feed(m.data);
  w.onerror = m => e.crash(new Error(m.message || 'El motor ha fallat'));
  w.postMessage('uci'); return e;
}
