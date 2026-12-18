import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { queueDailyResult, syncMiniGames } from './miniGameSync';
import { publishRemicodi, publishRemicrackDia, publishRemidoku, publishRemiglific } from './firebase';

vi.mock('./firebase', () => ({
  publishRemidoku: vi.fn(async () => true),
  publishRemicodi: vi.fn(async () => true),
  publishRemiglific: vi.fn(async () => true),
  publishRemicrackDia: vi.fn(async () => true),
}));

const today = '2026-12-18';
const yesterday = '2026-12-17';
const code = { spec: { kind: 'diari', rules: 3 }, solved: true, tries: 3, seconds: 45, secret: [1, 2, 3, 4] };
const glyph = { moves: 8, hints: 0, seconds: 40, board: [['1']] };
vi.mock('../remidoku/diari', async importOriginal => ({
  ...await importOriginal<typeof import('../remidoku/diari')>(),
  loadStore: () => ({ daily: { [today]: { moves: 15, minimum: 15, seconds: 45, hints: 0 } } }),
}));
vi.mock('../remicodi/desat', () => ({ loadStore: () => ({ daily: { [today]: code } }) }));
vi.mock('../remiglific/desat', () => ({ loadStore: () => ({ results: { [today]: glyph, [yesterday]: glyph } }) }));
vi.mock('../remicrackdia/desat', () => ({ loadStore: () => ({ daily: { [today]: { kind: 'diari', score: 1234 } } }) }));

beforeEach(() => {
  vi.clearAllMocks();
  const data = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => data.set(key, value),
    removeItem: (key: string) => data.delete(key),
  });
  vi.stubGlobal('window', new EventTarget());
});
afterEach(() => { vi.unstubAllGlobals(); });

it('envia els quatre resultats nous un sol cop, sense solucions ni taulers', async () => {
  await syncMiniGames('u', 'Pau', today);
  expect(publishRemidoku).not.toHaveBeenCalled();
  for (const game of ['remidoku', 'remicodi', 'remiglific', 'remicrackdia'] as const) queueDailyResult(game, today);
  await Promise.all([syncMiniGames('u', 'Pau', today), syncMiniGames('u', 'Pau', today)]);
  await syncMiniGames('u', 'Pau', today);
  for (const fn of [publishRemidoku, publishRemicodi, publishRemiglific, publishRemicrackDia]) expect(fn).toHaveBeenCalledTimes(1);
  expect(publishRemidoku).toHaveBeenCalledWith('u', today, expect.objectContaining({ alias: 'Pau', moves: 15 }));
  expect(publishRemicodi).toHaveBeenCalledWith('u', today, { alias: 'Pau', tries: 3, seconds: 45, rules: 3, score: expect.any(Number) });
  expect(publishRemiglific).toHaveBeenCalledWith('u', today, { alias: 'Pau', hints: 0, moves: 8, seconds: 40, score: expect.any(Number) });
  expect(publishRemicrackDia).toHaveBeenCalledWith('u', today, 'Pau', 1234);
});

it('conserva una pujada pendent només per al mateix compte i accepta el primer resultat remot', async () => {
  queueDailyResult('remidoku', today);
  vi.mocked(publishRemidoku).mockRejectedValueOnce(new Error('Sense xarxa')).mockResolvedValueOnce(false);
  await syncMiniGames('u', 'Pau', today);
  await syncMiniGames('altre', 'Joan', today);
  expect(publishRemidoku).toHaveBeenCalledTimes(1);
  await syncMiniGames('u', 'Pau', today);
  await syncMiniGames('u', 'Pau', today);
  expect(publishRemidoku).toHaveBeenCalledTimes(2);
});

it('només el RemiGlífic permet completar també el repte anterior', async () => {
  queueDailyResult('remiglific', yesterday);
  queueDailyResult('remiglific', today);
  queueDailyResult('remicrackdia', yesterday);
  await syncMiniGames('u', 'Pau', today);
  expect(publishRemiglific).toHaveBeenCalledTimes(2);
  expect(publishRemicrackDia).not.toHaveBeenCalled();
});

it('exclou derrotes, entrenaments i regles incorrectes del RemiCodi', async () => {
  for (const [kind, solved, rules] of [['diari', false, 3], ['atzar', true, 3], ['diari', true, 2]] as const) {
    code.spec = { kind, rules };
    code.solved = solved;
    queueDailyResult('remicodi', today);
    await syncMiniGames('u', 'Pau', today);
  }
  expect(publishRemicodi).not.toHaveBeenCalled();
});
