/* Pantalla encesa mentre s'analitza. */
let lock: any = null, want = false;
async function ask() {
  if (!want || lock || document.hidden || !('wakeLock' in navigator)) return;
  try { lock = await (navigator as any).wakeLock.request('screen'); lock.addEventListener('release', () => (lock = null)); if (!want) lock?.release(); } catch { lock = null; /* bateria baixa o no permès */ }
}
export function keepAwake(on: boolean) { want = on; if (on) ask(); else { lock?.release().catch(() => {}); lock = null; } }
document.addEventListener('visibilitychange', ask);

/** Demana al navegador que no esborri les dades quan li falti espai. */
export function keepData() { navigator.storage?.persist?.().catch(() => {}); }

/* Funcionament sense connexió i instal·lació, només a la web publicada. */
export function offline() {
  if (location.protocol !== 'https:' && location.hostname !== 'localhost') return;
  if (!('serviceWorker' in navigator)) return;
  for (const [rel, href] of [['manifest', 'manifest.webmanifest'], ['apple-touch-icon', 'icona-192.png'], ['icon', 'icona-192.png']]) { const l = document.createElement('link'); l.rel = rel; l.href = href; document.head.append(l); }
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
