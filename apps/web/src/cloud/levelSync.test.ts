import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { circuitIds, raiseReached, readReached } from '../series/store';
import { fetchLevels, submitLevels } from './firebase';
import { syncLevels } from './levelSync';

vi.mock('./firebase', () => ({ fetchLevels: vi.fn(), submitLevels: vi.fn() }));

beforeEach(() => {
  const data = new Map<string, string>();
  vi.stubGlobal('localStorage', { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => data.set(k, v) });
});
afterEach(() => { vi.unstubAllGlobals(); vi.clearAllMocks(); });

it('de cada joc es queda el nivell més alt i només puja el que falta al compte', async () => {
  raiseReached('remivent', 12);
  raiseReached('remisalts', 3);
  raiseReached('togans', 7);
  vi.mocked(fetchLevels).mockResolvedValue({ reached: { remivent: 5, remisalts: 30, remipinya: 8, togans: 7, futur: 4 } });
  await syncLevels('laia');
  expect(readReached()).toEqual({ remivent: 12, remisalts: 30, remipinya: 8, togans: 7 });
  expect(submitLevels).toHaveBeenCalledExactlyOnceWith('laia', { remivent: 12 });
});

it('no escriu res si el compte ja està al dia o si no s’ha jugat mai', async () => {
  vi.mocked(fetchLevels).mockResolvedValue(null);
  await syncLevels('laia');
  vi.mocked(fetchLevels).mockResolvedValue({ reached: { remivent: 5, remisalts: 'molts', remipiles: -3 } });
  await syncLevels('laia');
  expect(readReached()).toEqual({ remivent: 5 });
  expect(submitLevels).not.toHaveBeenCalled();
});

it('la regla de Firestore deixa lloc per a tots els jocs i només hi entra el propi jugador', () => {
  const rules = readFileSync(new URL('../../../../firestore.rules', import.meta.url), 'utf8');
  const block = rules.slice(rules.indexOf('match /nivells/{uid}')).split('\n    }\n')[0];
  expect(block).toContain("hasOnly(['reached', 'at'])");
  expect(block.match(/request\.auth\.uid == uid/g)).toHaveLength(2);
  expect(circuitIds.length).toBeLessThanOrEqual(Number(block.match(/size\(\) <= (\d+)/)![1]));
});
