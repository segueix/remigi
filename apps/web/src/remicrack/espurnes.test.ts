import { describe, expect, it } from 'vitest';
import { MAX_PARTICULES, VIDA_MAX, espurnesDelPas, posicio } from './espurnes';
import { emptyGrid, type Grid } from './remicrack';

const tile = (color: 'red' | 'blue' | 'black' | 'orange') => ({ kind: 'tile', color, value: 3 }) as Grid[number][number];
const graella = (): Grid => emptyGrid().map((f, r) => f.map((_, c) => (r === 0 && c === 0 ? ({ kind: 'die', value: 1, face: 2 } as unknown as Grid[number][number]) : tile((['red', 'blue', 'black', 'orange'] as const)[(r + c) % 4]!))));
const caselles = (n: number, retard = 0) => new Map(Array.from({ length: n }, (_, i) => [`${Math.floor(i / 8)},${i % 8}`, retard] as const));
const pas = (clearing: ReadonlyMap<string, number>, mes: Partial<Parameters<typeof espurnesDelPas>[0]> = {}) =>
  espurnesDelPas({ grid: graella(), cells: emptyGrid() as never, impacts: new Map(), clearing: clearing as Map<string, number>, blasts: [], burstKind: undefined, burstAt: undefined, burstMs: undefined, speed: 1, size: 8, ...mes } as Parameters<typeof espurnesDelPas>[0]);

describe('les partícules d’un esclat', () => {
  it('mai no passen del pressupost, ni amb el tauler sencer, dos esclats i una estrella', () => {
    for (const n of [1, 3, 8, 15, 28, 64]) {
      const tot = pas(caselles(n), {
        blasts: [{ pos: { row: 1, col: 1 }, color: 'red', delay: 0 }, { pos: { row: 5, col: 5 }, color: 'blue', delay: 90 }] as never,
        burstKind: 'estrella', burstAt: 100, burstMs: 900,
      });
      expect(tot.length, `${n} caselles`).toBeLessThanOrEqual(MAX_PARTICULES);
    }
  });

  it('una fitxa es trenca en trossos del seu color, amb espurnes i una sola ona de xoc', () => {
    const una = pas(new Map([['0,1', 0]]));
    const quants = (k: string) => una.filter((s) => s.kind === k).length;
    expect(quants('anell')).toBe(1);
    expect(quants('tros')).toBeGreaterThan(quants('espurna'));
    expect(quants('espurna')).toBeGreaterThan(0);
    // La neu i la sorra no brillen: només fan pols.
    const neu = pas(new Map([['0,1', 0]]), { grid: graella().map((f) => f.map(() => ({ kind: 'ninot' }) as unknown as Grid[number][number])) });
    expect(neu.filter((s) => s.kind === 'espurna' || s.kind === 'tros')).toHaveLength(0);
  });

  it('el material tou fa pols del seu color, sense anell lluminós', () => {
    for (const kind of ['boira', 'neu', 'sorra', 'ninot'] as const) {
      const grid = graella();
      grid[0]![0] = { id: 'm', kind };
      const part = pas(caselles(1), { grid });
      expect(part.length).toBeGreaterThan(0);
      expect(part.every(s => s.kind === 'pols')).toBe(true);
      if (kind === 'boira') expect(part[0]?.tint).toBe('#c4c6e4');
    }
  });

  it('no allarguen la jugada: cap no dura més que abans, i el temps segueix la velocitat de la cadena', () => {
    for (const speed of [1, 0.6])
      for (const s of pas(caselles(15, 200), { speed })) {
        expect(s.life).toBeLessThanOrEqual(VIDA_MAX * speed + 0.001);
        expect(s.start).toBeCloseTo(200 + 115 * speed, 5);
      }
  });

  it('també serveixen per a la graella de 6 × 10 del Tretigis, que no té caselles especials', () => {
    const grid = Array.from({ length: 10 }, () => Array.from({ length: 6 }, () => tile('blue'))) as Grid;
    const fila = new Map(Array.from({ length: 6 }, (_, c) => [`9,${c}`, 0] as const));
    const tot = pas(fila, { grid, cells: [] as never });
    expect(tot.length).toBeGreaterThan(6);
    expect(tot.length).toBeLessThanOrEqual(MAX_PARTICULES);
    expect(tot.every((s) => Number.isFinite(s.x) && Number.isFinite(s.y))).toBe(true);
  });

  it('surten de la casella, es frenen i són reproduïbles', () => {
    const a = pas(caselles(3));
    expect(pas(caselles(3))).toEqual(a);
    for (const s of a) {
      expect(posicio(s, 0)).toEqual([s.x, s.y]);
      const d = (t: number) => Math.hypot(posicio(s, t)[0] - s.x, posicio(s, t)[1] - s.y - (posicio({ ...s, reach: 0 }, t)[1] - s.y));
      expect(d(0.5) - d(0)).toBeGreaterThan(d(1) - d(0.5));
      expect(d(1)).toBeCloseTo(s.reach, 5);
    }
  });
});

it('la llum de l’estrella coincideix amb el cop de so a qualsevol velocitat', () => {
  for (const speed of [1, 0.65]) {
    const part = pas(caselles(0), { burstKind: 'estrella', burstAt: 90, burstMs: 1550 * speed, speed });
    expect(part[0]?.start).toBeCloseTo(90 + 700 * speed);
  }
});
