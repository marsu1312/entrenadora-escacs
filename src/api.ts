import { fromApi } from './core.ts';
import type { Game } from './types.ts';
export class ApiError extends Error { code: number; constructor(code: number, m: string) { super(m); this.code = code; } }
const wait = (ms: number) => new Promise(r => setTimeout(r, ms));
export async function getJson(url: string): Promise<any> {
  let r: Response;
  try { r = await fetch(url); } catch { throw new ApiError(0, 'No he pogut connectar amb Chess.com. Comprova la connexió o importa les partides en PGN des de Configuració.'); }
  if (r.status === 404) throw new ApiError(404, 'Chess.com no troba aquest usuari. Revisa que estigui ben escrit.');
  if (r.status === 403 || r.status === 429) throw new ApiError(r.status, `Chess.com ha limitat les peticions (error ${r.status}). M’he aturat; torna-ho a provar més tard o importa les partides en PGN.`);
  if (!r.ok) throw new ApiError(r.status, `Chess.com ha respost amb l’error ${r.status}. Torna-ho a provar més tard.`);
  return r.json();
}
/** Mesos que cal baixar: els que toquen la finestra i no estan tancats i desats. */
export function monthsToFetch(archives: string[], now: Date, cached: string[], days = 90): string[] {
  const from = new Date(now.getTime() - days * 864e5), min = from.getUTCFullYear() * 12 + from.getUTCMonth();
  return archives.filter(a => { const m = a.match(/\/(\d{4})\/(\d{2})$/); return m && +m[1] * 12 + +m[2] - 1 >= min && !cached.includes(m[1] + '/' + m[2]); }).reverse();
}
/** Una petició cada vegada, amb pausa. Cada mes es desa tan bon punt arriba. */
export async function sync(user: string, cached: string[], onMonth: (g: Game[], closed: string | null, i: number, n: number) => Promise<void>, pause = 1000) {
  const { archives } = await getJson(`https://api.chess.com/pub/player/${encodeURIComponent(user.toLowerCase())}/games/archives`);
  const now = new Date(), urls = monthsToFetch(archives ?? [], now, cached), since = now.getTime() / 1000 - 90 * 86400;
  const cur = `${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
  for (let i = 0; i < urls.length; i++) {
    await wait(pause);
    const m = urls[i].slice(-7), data = await getJson(`https://api.chess.com/pub/player/${encodeURIComponent(user.toLowerCase())}/games/${m}`);
    const g = (data.games ?? []).map((x: any) => fromApi(x, user)).filter((x: Game | null): x is Game => !!x && x.endTime >= since);
    await onMonth(g, m === cur ? null : m, i + 1, urls.length);
  }
}
