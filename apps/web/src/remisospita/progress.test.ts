import { afterEach, expect, it, vi } from 'vitest';
import { readCases, recordCase } from './progress';

afterEach(() => vi.unstubAllGlobals());

it('conserva el primer resultat de cada dia i els casos que s’havien resolt amb el dau', () => {
  let saved = '{"practiceWins":2}';
  vi.stubGlobal('localStorage', { getItem: () => saved, setItem: (_key: string, value: string) => { saved = value; } });
  const result = { hints: 1, trials: 3 };
  recordCase('2026-12-19', result);
  recordCase('2026-12-19', { hints: 0, trials: 0 });
  recordCase('2026-12-20', result);
  expect(readCases().daily).toEqual({ '2026-12-19': result, '2026-12-20': result });
  expect(readCases().practiceWins).toBe(2);
});
