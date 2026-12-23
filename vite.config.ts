import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
// La versió surt del contingut: el mateix codi dona sempre el mateix fitxer.
const h = createHash('sha1'); for (const d of ['src', 'public']) for (const f of readdirSync(d).sort()) h.update(f).update(readFileSync(`${d}/${f}`)); h.update(readFileSync('index.html')).update(readFileSync('package-lock.json'));
const version = h.digest('hex').slice(0, 12);
const versio: Plugin = { name: 'versio', generateBundle() { this.emitFile({ type: 'asset', fileName: 'versio.txt', source: version }); } };
export default defineConfig({ base: './', define: { __VERSIO__: JSON.stringify(version) }, plugins: [viteSingleFile(), versio], build: { chunkSizeWarningLimit: 6000 } });
