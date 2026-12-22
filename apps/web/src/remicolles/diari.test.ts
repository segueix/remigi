import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import daily from './daily';
import { dailyId, launchDay, loadStore, recordResult, savePlay, STORE_KEY, touched, WEEKS } from './diari';
import levels from './levels';
import { countSolutions, decode, deductions, encode } from './puzzle';
import { collesScore, remicollesEntry, remicollesTopRanking } from './ranking';

const day = '2026-12-23';
const play = { colles: [[0, 1, 2]], hints: 1, undos: 2, elapsed: 61_200 };

beforeEach(() => {
  const data = new Map<string, string>();
  vi.stubGlobal('localStorage', { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => data.set(k, v) });
});
afterEach(() => { vi.unstubAllGlobals(); });

describe('RemiColles del dia', () => {
  it('té 52 setmanes de taulers únics, deduïbles i diferents dels 140 dels daus', () => {
    expect(daily).toHaveLength(WEEKS * 7);
    const boardOf = (text: string) => text.slice(0, text.lastIndexOf(':'));
    expect(new Set([...daily, ...levels].map(boardOf)).size).toBe(daily.length + levels.length);
    daily.forEach((text, i) => {
      const level = decode(text);
      expect(encode(level)).toBe(text);
      expect(level.solution.flat().sort((a, b) => a - b), 'tauler ' + i).toEqual([...level.tiles.keys()]);
      expect(countSolutions(level), 'tauler ' + i).toBe(1);
      expect(deductions(level), 'tauler ' + i).not.toBeNull();
    });
  }, 20_000);

  it('cada dia de la setmana té sempre la mateixa mida, també en tornar a començar el banc', () => {
    const size = (d: string) => decode(daily[dailyId(d)]).tiles.length;
    const week = [21, 22, 23, 24, 25, 26, 27].map(n => size('2026-12-' + n));
    expect(week).toEqual([16, 16, 20, 20, 25, 30, 36]);
    // Dilluns i diumenge de la setmana 53, i un diumenge abans del llançament.
    expect(dailyId('2027-12-20')).toBe(0);
    expect(size('2027-12-26')).toBe(36);
    expect(size('2026-12-20')).toBe(36);
    // El canvi d’hora no salta ni repeteix cap tauler.
    expect(dailyId('2027-03-29') - dailyId('2027-03-28')).toBe(1);
    expect(dailyId(launchDay)).toBe(2);
  });

  it('desa la partida i només compta el primer resultat', () => {
    savePlay(day, play);
    expect(loadStore(day).play).toMatchObject(play);
    expect(loadStore('2026-12-24').play).toBeNull();
    expect(recordResult(day, play)).toEqual({ hints: 1, undos: 2, seconds: 62 });
    expect(recordResult(day, { ...play, hints: 0, elapsed: 1 })).toEqual({ hints: 1, undos: 2, seconds: 62 });
    savePlay(day, play);
    expect(loadStore(day)).toEqual({ daily: { [day]: { hints: 1, undos: 2, seconds: 62 } }, play: null });
  });

  it('mirar el tauler no el posa a mitges i un desat malmès no trenca res', () => {
    expect(touched({ colles: [], hints: 0, undos: 0, elapsed: 5000 })).toBe(false);
    expect(touched(play)).toBe(true);
    for (const bad of ['{', 'null', '{"daily":{"2026-12-23":{"hints":-1,"undos":0,"seconds":5},"x":1},"play":{"day":"2026-12-23"}}']) {
      localStorage.setItem(STORE_KEY, bad);
      expect(loadStore(day)).toEqual({ daily: {}, play: null });
    }
  });

  it('ordena per pistes i després per temps, i descarta els índexs que no quadren', () => {
    expect(collesScore(0, 86_399)).toBeGreaterThan(collesScore(1, 1));
    expect(() => remicollesEntry('Anna', { hints: 100, seconds: 5 })).toThrow();
    expect(() => remicollesEntry('Anna', { hints: 0, seconds: 0 })).toThrow();
    const row = (id: string, hints: number, seconds: number) => ({ id, data: remicollesEntry(id, { hints, seconds }) });
    const rows = [row('a', 1, 10), row('b', 0, 300), row('c', 0, 90), row('d', 0, 90), { id: 'x', data: { ...row('x', 0, 5).data, score: 1 } }];
    const ranked = remicollesTopRanking(rows, 'jo', { hints: 2, undos: 0, seconds: 40 }, 'Jo', 50);
    expect(ranked.map(({ id, place }) => [id, place])).toEqual([['c', 1], ['d', 1], ['b', 3], ['a', 4], ['jo', 0]]);
  });
});
