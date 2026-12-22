/** IndexedDB amb recanvi a memòria si el navegador no la permet. */
export const STORES = ['games', 'analyses', 'cards', 'kv'] as const;
export type Store = (typeof STORES)[number];
export class DB {
  private db: IDBDatabase | null = null;
  get persistent() { return !!this.db; }
  static async open(user: string): Promise<DB> {
    const d = new DB();
    try {
      d.db = await new Promise((ok, ko) => {
        const r = indexedDB.open(`entrenadora:${user.toLowerCase()}`, 1);
        r.onupgradeneeded = () => STORES.forEach(s => r.result.createObjectStore(s));
        r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); r.onblocked = () => ko(new Error('blocked'));
      });
    } catch { d.db = null; }
    return d;
  }
  async all<T>(s: Store): Promise<[string, T][]> {
    if (!this.db) return [];
    const st = this.db.transaction(s).objectStore(s);
    const get = <R>(r: IDBRequest<R>) => new Promise<R>((ok, ko) => { r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); });
    const [k, v] = await Promise.all([get(st.getAllKeys()), get(st.getAll())]);
    return k.map((x, i) => [String(x), v[i] as T]);
  }
  put(s: Store, rows: [string, unknown][]): Promise<void> {
    if (!this.db || !rows.length) return Promise.resolve();
    return new Promise((ok, ko) => {
      const t = this.db!.transaction(s, 'readwrite'); rows.forEach(([k, v]) => t.objectStore(s).put(v, k));
      t.oncomplete = () => ok(); t.onerror = t.onabort = () => ko(t.error);
    });
  }
  close() { this.db?.close(); }
}
