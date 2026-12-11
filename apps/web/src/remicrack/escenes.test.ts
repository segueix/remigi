import { describe, expect, it } from 'vitest';
import { CHAPTER_LENGTH } from './nivells';
import { SCENES, type SceneCtx } from './escenes';
import { STORY } from './capitols';
import { MID, chapterBounds, chapterMap, nodePos, pathXAt } from './cami';

/** El context d'una escena, com el que li dona `chapterMap` (sense eines de dibuix: només es miren les posicions). */
function ctx(chapter: number): SceneCtx {
  const { top, bottom } = chapterBounds(chapter);
  let s = chapter;
  const kit = new Proxy({}, { get: () => new Proxy(() => '', { get: () => () => '', apply: () => '' }) });
  return {
    top,
    bottom,
    R: () => ((s = (s * 9301 + 49297) % 233280) / 233280),
    christmas: false,
    y: (f) => bottom - f * (bottom - top),
    pathX: pathXAt,
    beside: (y, d) => (pathXAt(y) > MID ? pathXAt(y) - d : pathXAt(y) + d),
    k: kit as SceneCtx['k'],
    put: (svg) => svg,
    maybe: (svg) => svg,
  };
}

describe('les escenes fetes a mà', () => {
  it('cada capítol de la història des del 11 en té una', () => {
    for (let c = 11; c <= STORY.length; c++) expect(SCENES[c], `capítol ${c}`).toBeTypeOf('function');
  });

  it('cap lloc dibuixat no tapa cap nivell del seu capítol', () => {
    for (const c of Object.keys(SCENES).map(Number)) {
      const scene = SCENES[c]!(ctx(c));
      for (const q of scene.keep.filter((k) => k.solid))
        for (let l = (c - 1) * CHAPTER_LENGTH; l <= c * CHAPTER_LENGTH + 1; l++) {
          const p = nodePos(l);
          expect(Math.hypot(p.x - q.x, p.y - q.y), `capítol ${c}, nivell ${l}, lloc a (${Math.round(q.x)}, ${Math.round(q.y)})`).toBeGreaterThan(q.r + 18);
        }
      expect(scene.props).toBeGreaterThan(0);
      expect(scene.props).toBeLessThanOrEqual(0.5);
    }
  });

  it('el mapa d’un capítol amb escena és sempre el mateix i porta l’escena', () => {
    const a = chapterMap(17, false).ground;
    expect(a).toContain('#fff6c2'); // el raig del far
    expect(chapterMap(17, false).ground).toBe(a);
    expect(chapterMap(14, false).ground).toContain('#8a2f1f'); // la secció del Croscat
  });
});
