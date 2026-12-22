import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { queueDailyResult, syncMiniGames } from './miniGameSync';
import { publishRemicrackDia, publishRemidoku, publishRemiglific } from './firebase';

vi.mock('./firebase', () => ({
  publishRemidoku: vi.fn(async () => true),
  publishRemiglific: vi.fn(async () => true),
  publishRemicrackDia: vi.fn(async () => true),
}));

const today = '2026-12-18';
const yesterday = '2026-12-17';
const four = { moves: 13, minimum: 13, seconds: 45, hints: 0, board: [1, 2, 3] };
const glyph = { moves: 8, hints: 0, seconds: 40, board: [['1']] };
vi.mock('../remidoku/diari', async importOriginal => ({
  ...await importOriginal<typeof import('../remidoku/diari')>(),
  loadStore: () => ({ daily: { [today]: { moves: 15, minimum: 15, seconds: 45, hints: 0 } } }),
}));
vi.mock('../remicolles/diari', async importOriginal => ({
  ...await importOriginal<typeof import('../remicolles/diari')>(),
  loadStore: () => ({ daily: { [today]: { hints: 1, undos: 4, seconds: 95 } }, play: null }),
}));
vi.mock('../remiquatre/desat', () => ({ loadStore: () => ({ daily: { [today]: four } }) }));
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
  localStorage.setItem('remigi:pendent:remicrackdia:0', JSON.stringify({ day: today, uid: null }));
  for (const game of ['remidoku', 'remiquatre', 'remicolles', 'remiglific'] as const) queueDailyResult(game, today);
  await Promise.all([syncMiniGames('u', 'Pau', today), syncMiniGames('u', 'Pau', today)]);
  await syncMiniGames('u', 'Pau', today);
  expect(publishRemidoku).toHaveBeenCalledTimes(2);
  expect(publishRemiglific).toHaveBeenCalledTimes(2);
  expect(publishRemiglific).toHaveBeenCalledWith('u', today, { alias: 'Pau', hints: 1, seconds: 95, score: 9_899_905 }, 'remicolles');
  expect(publishRemidoku).toHaveBeenCalledWith('u', today, expect.objectContaining({ alias: 'Pau', moves: 15 }));
  expect(publishRemidoku).toHaveBeenCalledWith('u', today,
    { alias: 'Pau', moves: 13, minimum: 13, seconds: 45, hints: 0, score: expect.any(Number) }, 'remiquatre');
  expect(publishRemiglific).toHaveBeenCalledWith('u', today, { alias: 'Pau', hints: 0, moves: 8, seconds: 40, score: expect.any(Number) });
  expect(publishRemicrackDia).not.toHaveBeenCalled();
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
  await syncMiniGames('u', 'Pau', today);
  expect(publishRemiglific).toHaveBeenCalledTimes(2);
  expect(publishRemicrackDia).not.toHaveBeenCalled();
});

it('no publica el RemiQuatre ni el RemiColles d’una altra data', async () => {
  queueDailyResult('remiquatre', yesterday);
  queueDailyResult('remicolles', yesterday);
  await syncMiniGames('u', 'Pau', today);
  expect(publishRemidoku).not.toHaveBeenCalled();
  expect(publishRemiglific).not.toHaveBeenCalled();
});
