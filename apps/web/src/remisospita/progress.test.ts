import { afterEach, expect, it, vi } from 'vitest';
import { readCases, recordCase } from './progress';

afterEach(() => vi.unstubAllGlobals());

it('conserva el primer resultat de cada dia i separa els casos del dau', () => {
  let saved = '{';
  vi.stubGlobal('localStorage', { getItem: () => saved, setItem: (_key: string, value: string) => { saved = value; } });
  const result = { hints: 1, trials: 3 };
  recordCase('2026-12-19', '', result);
  recordCase('2026-12-19', '', { hints: 0, trials: 0 });
  for (const practice of ['a', 'a', 'b']) recordCase('2026-12-19', practice, result);
  recordCase('2026-12-20', '', result);
  expect(readCases().daily).toEqual({ '2026-12-19': result, '2026-12-20': result });
  expect(readCases().practiceWins).toBe(2);
});
