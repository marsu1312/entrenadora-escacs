import { beforeAll, expect, it, vi } from 'vitest';
let A: typeof import('../src/aspecte.ts');
beforeAll(async () => { vi.stubGlobal('document', { documentElement: { dataset: {} }, querySelectorAll: () => [], addEventListener: () => {} }); A = await import('../src/aspecte.ts'); });
it('compta les caselles que canvien', () => { const s = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w'; expect(A.changed(s, s)).toBe(0); expect(A.changed(s, 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b')).toBe(2); });
it('gira la miniatura per a les negres', () => { expect(A.thumb('8/8/8/8/8/8/8/K7 w', 'white')).toContain('left:0%;top:87.5%'); expect(A.thumb('8/8/8/8/8/8/8/K7 w', 'black')).toContain('left:87.5%;top:0%'); });
it('el peó corona en acabar', () => { expect(A.path(3, 8)).toContain('pawn'); expect(A.path(8, 8)).toContain('queen'); expect(A.path(0, 0)).toBe(''); });
it('marca els dies entrenats', () => expect(A.lastWeek(['2026-12-22', '2026-12-01'], '2026-12-23')).toContain('1 dies entrenats'));
