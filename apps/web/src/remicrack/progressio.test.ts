import { describe, expect, it } from 'vitest';
import { LAND_ORDER } from './cami';
import { LAND_NEIGHBOURS, STORY, STORY_JUMPS, TITLES, nextLand, titleOf } from './capitols';

describe('la progressió de terres d’un capítol al següent', () => {
  it('les veïnes van en els dos sentits i cap terra queda aïllada', () => {
    for (const land of LAND_ORDER) {
      expect(LAND_NEIGHBOURS[land].length, land).toBeGreaterThan(0);
      for (const n of LAND_NEIGHBOURS[land]) expect(LAND_NEIGHBOURS[n]).toContain(land);
    }
  });

  it('a la història, cada capítol segueix a una terra veïna, llevat dels salts que explica el conte', () => {
    for (let c = 2; c <= STORY.length; c++) {
      const from = STORY[c - 2]!.ground;
      const to = STORY[c - 1]!.ground;
      if (!nextLand(from, to)) expect(STORY_JUMPS[c], `capítol ${c}: ${from} → ${to}`).toBeTruthy();
    }
    // Els salts són de la història (i n'expliquen un de veritat).
    for (const c of Object.keys(STORY_JUMPS).map(Number)) {
      expect(c).toBeLessThanOrEqual(STORY.length);
      expect(nextLand(STORY[c - 2]!.ground, STORY[c - 1]!.ground)).toBe(false);
    }
  });

  it('al mode automàtic, gairebé sempre a una terra veïna, i mai dos capítols seguits a la mateixa', () => {
    let near = 0;
    let total = 0;
    const from = STORY.length + 1;
    for (let c = from; c < from + TITLES.length * 4; c++) {
      const a = titleOf(c - 1).ground;
      const b = titleOf(c).ground;
      if (c > from) expect(b, `capítol ${c}`).not.toBe(a);
      total++;
      if (nextLand(a, b)) near++;
    }
    expect(near / total).toBeGreaterThanOrEqual(0.85);
  });

  it('cada volta del mode automàtic encara passa per tots els títols', () => {
    const names = new Set<string>();
    for (let c = STORY.length + 1; c <= STORY.length + TITLES.length; c++) names.add(titleOf(c).name);
    expect(names.size).toBe(TITLES.length);
  });
});
