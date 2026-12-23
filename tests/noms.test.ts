import { expect, it } from 'vitest';
import { nom } from '../src/noms.ts';
it('tradueix els noms coneguts i respecta la resta', () => { expect(nom('Caro Kann Defense')).toBe('Defensa Caro-Kann'); expect(nom("Petrov's Defense")).toBe('Defensa Petrov'); expect(nom('Cosa Rara')).toBe('Cosa Rara'); expect(nom('')).toBe(''); });
