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

/* App a la pantalla d'inici d'un iPhone o iPad: reserva lloc per a la línia de baix encara que el sistema no en digui la mida. */
if ((navigator as any).standalone === true && Math.max(screen.width, screen.height) >= 812) document.documentElement.toggleAttribute('data-line', true);

/* Avís de versió nova: a la pantalla d'inici del mòbil l'app pot quedar oberta dies sense recarregar-se. */
declare const __VERSIO__: string;
export function watchVersion(found: () => void) {
  if (location.protocol !== 'https:' && location.hostname !== 'localhost') return; let last = 0;
  const look = async () => {
    if (document.hidden || !navigator.onLine || Date.now() - last < 6e5) return; last = Date.now();
    try { const r = await fetch(`versio.txt?${last}`, { cache: 'no-store' }), v = r.ok ? (await r.text()).trim() : ''; if (/^[0-9a-f]{12}$/.test(v) && v !== __VERSIO__) found(); } catch { /* sense connexió */ }
  };
  document.addEventListener('visibilitychange', look); setTimeout(look, 4000);
}

/* Funcionament sense connexió i instal·lació, només a la web publicada. */
export function offline() {
  if (location.protocol !== 'https:' && location.hostname !== 'localhost') return;
  if (!('serviceWorker' in navigator)) return;
  for (const [rel, href] of [['manifest', 'manifest.webmanifest'], ['apple-touch-icon', 'gambit-180.png'], ['icon', 'gambit-192.png']]) { const l = document.createElement('link'); l.rel = rel; l.href = href; document.head.append(l); }
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

/** Lliscar el dit de costat: cap a l'esquerra avança, cap a la dreta recula. La vora queda lliure per al gest de tornar de l'iPhone. */
export function lliscar(el: HTMLElement, f: (d: 1 | -1) => void) {
  let x = 0, y = 0, ok = false;
  el.addEventListener('touchstart', e => { const t = e.touches[0]; x = t.clientX; y = t.clientY; ok = e.touches.length === 1 && x > 24; }, { passive: true });
  el.addEventListener('touchend', e => { const t = e.changedTouches[0], dx = t.clientX - x; if (ok && Math.abs(dx) > 40 && Math.abs(dx) > 1.6 * Math.abs(t.clientY - y)) f(dx < 0 ? 1 : -1); ok = false; }, { passive: true });
}
