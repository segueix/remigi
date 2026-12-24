import { describe, expect, it } from 'vitest';
import { CHAPTER_LENGTH } from './nivells';
import { SCENES, type SceneCtx } from './escenes';
import { STORY } from './capitols';
import { mesDelCapitol } from './rebost';
import { MID, chapterBounds, chapterMap, chapterRope, nodePos, pathXAt } from './cami';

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
    mes: mesDelCapitol(chapter),
    y: (f) => bottom - f * (bottom - top),
    pathX: pathXAt,
    beside: (y, d) => (pathXAt(y) > MID ? pathXAt(y) - d : pathXAt(y) + d),
    k: kit as SceneCtx['k'],
    put: (svg) => svg,
    maybe: (svg) => svg,
    rebost: () => '',
  };
}

describe('les escenes fetes a mà', () => {
  it('cada capítol de la història des del primer en té una', () => {
    for (let c = 1; c <= STORY.length; c++) expect(SCENES[c], `capítol ${c}`).toBeTypeOf('function');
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

describe('el capítol 21, els ametllers en flor', () => {
  it('té els marges de pedra seca de banda a banda, el rec, l’ametller vell i les peces noves del rebost', () => {
    const m = chapterMap(21, false);
    expect(m.ground.match(/stroke="#6f6553" stroke-width="18"/g), 'els cinc marges').toHaveLength(5);
    expect(m.ground).toContain('class="rc-gronxa"');
    expect(m.ground).toContain('rc-petals-2');
    expect(m.lights.match(/class="llum"/g)!.length, 'llums de nit').toBeGreaterThanOrEqual(5);
    for (const id of ['senyal', 'estenedor', 'cabas-ametlles', 'carreto', 'espantaocells', 'estel-de-paper']) {
      // Les que l'escena posa a mà no les repeteix l'atzar.
      expect(m.pieces.filter((p) => p === `rebost:${id}`), id).toHaveLength(1);
    }
  });

  it('la idea central es veu sencera a la franja del mòbil (310–690)', () => {
    const scene = SCENES[21]!(ctx(21));
    const vell = scene.keep.reduce((a, b) => (b.solid && b.r > a.r ? b : a), { x: 0, y: 0, r: 0 });
    expect(vell.r).toBeGreaterThan(100);
    expect(vell.x - 107).toBeGreaterThan(310);
    expect(vell.x + 107).toBeLessThan(690);
    expect(scene.props).toBeLessThanOrEqual(0.25);
  });
});

describe('el camí de fitxes', () => {
  it('manté el mateix tram a les dues vores del capítol i distingeix el progrés', () => {
    const interval = (chapter: number, current: number) =>
      chapterRope(chapter, current, false).split(/(?=<g data-pas=")/)
        .filter(s => s.startsWith('<g data-pas="15"'));
    expect(interval(1, 16).length).toBeGreaterThanOrEqual(3);
    expect(interval(1, 16)).toEqual(interval(2, 16));
    expect(interval(1, 15)).not.toEqual(interval(1, 16));
  });

  it('manté visibles els llocs dels primers deu capítols en una pantalla de 320 px', () => {
    for (let ch = 1; ch <= 10; ch++) {
      const scene = SCENES[ch]!(ctx(ch));
      const sites = scene.keep.filter(s => s.solid);
      expect(sites.length).toBeGreaterThanOrEqual(3);
      for (const site of sites) expect(Math.abs(site.x - MID)).toBeLessThan(160);
    }
  });

  it('reserva els objectes aquàtics de la riera per als gorgs', () => {
    const map = chapterMap(2, false);
    expect(map.ground).toContain('rc-corrent');
    expect(map.pieces.some(id => id.startsWith('illes:'))).toBe(false);
  });
});

describe('els canvis dels mapes que ja es poden jugar', () => {
  it('no es veuen abans del seu mes: ni les illetes noves ni les peces que completen els kits', () => {
    // El 16, al desembre, encara amb les illetes d'abans; al gener, amb l'arc i el rai gran.
    const abans = chapterMap(16, false, '2026-12');
    const ara = chapterMap(16, false, '2027-01');
    expect(ara.ground).not.toBe(abans.ground);
    expect(chapterMap(16, false).ground.length).toBeGreaterThan(0);
    // Els kits, amb tres o quatre peces al desembre (la capsa i la festa ja en tenien sis i cinc) i fins a sis al gener.
    const kits = (c: number, mes: string) => chapterMap(c, false, mes).pieces.filter((p) => /^kit:/.test(p)).map((p) => Number(p.split(':')[2]));
    const capsaIFesta = (c: number) => ['capsa', 'festa'].includes(STORY[c - 1]!.kit ?? '');
    for (let c = 1; c <= 20; c++) if (!capsaIFesta(c)) expect(Math.max(0, ...kits(c, '2026-12')), `capítol ${c}`).toBeLessThan(4);
    expect(Array.from({ length: 20 }, (_, i) => i + 1).some((c) => kits(c, '2027-01').some((i) => i >= 4))).toBe(true);
  }, 30_000);
});
