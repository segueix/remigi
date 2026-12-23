import { describe, expect, it } from 'vitest';
import { LEVELS, MILESTONE } from '../series/progress';
import { layout, sideOf, type Spot } from './circle';
import levels from './levels';
import { decode, encode, remove, sets, solve, stretch, type Ring } from './puzzle';

const rings = levels.map(decode);

describe('RemiSardana', () => {
  it('troba els grups i les escales de costat, també on es tanca la rotllana', () => {
    // L’escala 3-4-5 passa per sobre del tall, i el grup de nous és al mig.
    expect(sets([4, 5, 9, 19, 29, 3])).toEqual([[9, 19, 29], [3, 4, 5]]);
    expect(sets([5, 4, 3, 18])).toEqual([[5, 4, 3]]);
    // Desordenada no val, encara que siguin números seguits.
    expect(sets([3, 5, 4, 18])).toEqual([]);
    // De quatre se’n poden treure tres.
    expect(sets([1, 2, 3, 4, 28])).toEqual([[1, 2, 3], [1, 2, 3, 4], [2, 3, 4]]);
    // Una rotllana que és tota d’un grup només compta un cop.
    expect(sets([7, 17, 27])).toEqual([[7, 17, 27]]);
  });

  it('allarga la tria pels dos costats i només si pot ser un conjunt', () => {
    const ring = [4, 5, 9, 19, 29, 3];
    expect(stretch(ring, [9], 29)).toEqual([9, 19, 29]);
    expect(stretch(ring, [5], 3)).toEqual([3, 4, 5]);
    expect(stretch(ring, [4, 5], 3)).toEqual([3, 4, 5]);
    expect(stretch(ring, [9], 19)).toEqual([9, 19]);
    expect(stretch(ring, [5], 9)).toBeNull();
    expect(stretch(ring, [4], 19)).toBeNull();
    // Amb tota la rotllana del mateix número, dos tocs l’acaben.
    expect(stretch([7, 17, 27], [7], 27)).toHaveLength(3);
  });

  it('en marxar un conjunt, les veïnes queden de costat', () => {
    const ring = remove([1, 7, 17, 27, 2, 3], [7, 17, 27]);
    expect(ring).toEqual([1, 2, 3]);
    expect(sets(ring)).toEqual([[1, 2, 3]]);
    expect(solve([1, 7, 17, 27, 2, 3]).path).toEqual([[7, 17, 27], [1, 2, 3]]);
    expect(solve([1, 7, 17, 27, 2, 13]).path).toBeNull();
  });

  it('té 140 nivells diferents, sense fitxes repetides i amb més d’un començament', () => {
    // Cap no és un altre de girat.
    const turned = levels.map(level => [...level].map((_, i) => level.slice(i) + level.slice(0, i)).sort()[0]);
    expect(new Set(turned).size).toBe(LEVELS);
    rings.forEach((ring, i) => {
      const name = 'nivell ' + (i + 1);
      expect(encode(ring), name).toBe(levels[i]);
      expect(new Set(ring).size, name).toBe(ring.length);
      expect(ring.every(tile => tile % 10 > 0 && tile < 40), name).toBe(true);
      expect(sets(ring).length, name).toBeGreaterThan(1);
    });
  });

  it('tots els nivells es poden buidar i la pista mira pocs estats', () => {
    rings.forEach((ring, i) => {
      const { path } = solve(ring);
      expect(path, 'nivell ' + (i + 1)).not.toBeNull();
      const left = path!.reduce<Ring>((left, tiles) => {
        expect(sets(left)).toContainEqual(tiles);
        return remove(left, tiles);
      }, ring);
      expect(left).toEqual([]);
      // Tot el que es pot arribar a trobar, encara que no hi hagi sortida.
      const seen = new Set<string>([ring.join()]);
      const queue = [ring];
      for (const at of queue) for (const tiles of sets(at)) {
        const next = remove(at, tiles);
        if (!seen.has(next.join())) { seen.add(next.join()); queue.push(next); }
      }
      expect(seen.size).toBeLessThan(1_000);
    });
  });

  it('cada tram del mapa té almenys tantes fitxes com l’anterior', () => {
    const sums = Array.from({ length: LEVELS / MILESTONE }, (_, s) =>
      rings.slice(s * MILESTONE, (s + 1) * MILESTONE).reduce((sum, ring) => sum + ring.length, 0));
    sums.slice(1).forEach((n, i) => expect(n).toBeGreaterThanOrEqual(sums[i]));
  });

  it('a la rotllana dibuixada cap fitxa no en tapa cap altra ni surt del tauler', () => {
    const apart = (a: Spot, b: Spot) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
    for (const ring of rings.filter((_, i) => i % 7 === 0)) {
      const edge = sideOf(ring.length) / 2 - .5;
      // Tots els moments d’una partida que treu sempre el primer conjunt, i d’una que treu l’últim.
      for (const end of [0, -1]) {
        for (let left = ring; left.length; left = remove(left, sets(left).at(end) ?? left)) {
          const spots = layout(ring.length, left.map(tile => ring.indexOf(tile)));
          spots.forEach((spot, i) => {
            expect(Math.max(Math.abs(spot.x), Math.abs(spot.y))).toBeLessThanOrEqual(edge);
            for (const other of spots.slice(0, i)) expect(apart(spot, other)).toBeGreaterThan(.9);
          });
        }
      }
    }
  });
});
