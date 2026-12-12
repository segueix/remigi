import { describe, expect, it } from 'vitest';
import { chapterMap } from './cami';
import { STORY } from './capitols';
import { O } from './decorat';
import { MES_INICI, PECES_PER_MES, REBOST, mesDelCapitol, mesosDeLaHistoria } from './rebost';
import { svgBox } from './silueta';

/**
 * La varietat dels mapes (`docs/REMICRACK-MES.md`, «El rebost de peces»):
 * el rebost creix cada mes, les peces noves tenen variants, els mapes no
 * repeteixen sempre les mateixes peces i les decoracions de les escenes no es
 * perden per falta de lloc.
 */
const chapters = [...Array.from({ length: STORY.length }, (_, i) => i + 1), STORY.length + 5, STORY.length + 13];
const seeded = (seed: number) => {
  let s = seed;
  return () => ((s = (s * 9301 + 49297) % 233280) / 233280);
};
/** El dibuix sense les xifres (posicions i mides), però amb els colors: el que queda és la forma i el color. */
const forma = (svg: string) => svg.replace(/(?<![#\w])-?\d+(\.\d+)?/g, '');

describe('el rebost de peces', () => {
  const noves = REBOST.filter((p) => !p.reus);

  it('cada peça té un nom únic, un mes i les terres on encaixa', () => {
    expect(new Set(REBOST.map((p) => p.id)).size).toBe(REBOST.length);
    for (const p of REBOST) {
      expect(p.des, p.id).toMatch(/^\d{4}-\d{2}$/);
      expect(p.des >= MES_INICI, p.id).toBe(true);
      expect(p.terres.length, p.id).toBeGreaterThan(0);
    }
  });

  it(`cada mes de la història estrena com a mínim ${PECES_PER_MES} peces noves, i mai menys que el mes anterior`, () => {
    let abans = 0;
    for (const mes of mesosDeLaHistoria()) {
      const n = noves.filter((p) => p.des === mes).length;
      expect(n, `peces noves del ${mes}`).toBeGreaterThanOrEqual(Math.max(PECES_PER_MES, abans));
      abans = n;
    }
  });

  it('cada peça nova és de joguina, de mida de mapa, reproduïble i amb tres variants ben diferents com a mínim', () => {
    for (const p of noves) {
      const svgs = Array.from({ length: 16 }, (_, i) => p.draw(500, -1000, seeded(i * 7 + 1), i % 3));
      expect(p.draw(500, -1000, seeded(5), 0), `${p.id}: reproduïble`).toBe(p.draw(500, -1000, seeded(5), 0));
      expect(svgs[0], `${p.id}: el contorn de joguina`).toContain(O);
      expect(new Set(svgs.map(forma)).size, `${p.id}: variants`).toBeGreaterThanOrEqual(3);
      for (const s of svgs) {
        const b = svgBox(s)!;
        expect(b.x1 - b.x0, `${p.id}: amplada`).toBeGreaterThan(14);
        expect(b.x1 - b.x0, `${p.id}: amplada`).toBeLessThan(80);
        expect(b.y1 - b.y0, `${p.id}: alçada`).toBeLessThan(80);
      }
    }
  });

  it('les peces noves de cada mes surten als mapes dels capítols del seu mes', () => {
    for (const mes of mesosDeLaHistoria()) {
      const delMes = chapters.filter((c) => c <= STORY.length && mesDelCapitol(c) === mes);
      const usades = new Set(delMes.flatMap((c) => chapterMap(c, false).pieces));
      for (const p of noves.filter((q) => q.des === mes)) expect(usades.has(`rebost:${p.id}`), `${p.id} (${mes})`).toBe(true);
    }
  }, 60_000);

  it('les peces noves no canvien els mapes dels mesos anteriors', () => {
    for (const c of chapters) {
      const mes = mesDelCapitol(c);
      for (const id of chapterMap(c, false).pieces.filter((q) => q.startsWith('rebost:'))) {
        const p = REBOST.find((q) => `rebost:${q.id}` === id)!;
        expect(p.des <= mes, `capítol ${c}: ${p.id}`).toBe(true);
      }
    }
  }, 60_000);
});

describe('el mapa del joc està al dia', () => {
  const rebost = (c: number, mes: string) => chapterMap(c, false, mes).pieces.filter((q) => q.startsWith('rebost:')).map((id) => REBOST.find((q) => `rebost:${q.id}` === id)!);

  it('els primers capítols porten les peces estrenades el mes d’avui', () => {
    for (const mes of mesosDeLaHistoria()) {
      const delMes = (c: number) => rebost(c, mes).filter((p) => p.des === mes).length;
      // Qui comença a jugar (capítols 1–3) ja veu les novetats del mes.
      expect([1, 2, 3].reduce((n, c) => n + delMes(c), 0), mes).toBeGreaterThanOrEqual(3);
    }
  }, 60_000);

  it('cap capítol no porta peces d’un mes que encara no ha començat', () => {
    const primer = MES_INICI;
    for (const c of chapters) for (const p of rebost(c, primer)) expect(p.des <= primer, `capítol ${c}: ${p.id}`).toBe(true);
  }, 60_000);

  it('sense el mes d’avui (l’àlbum de postals), cada capítol conserva el seu mapa', () => {
    expect(chapterMap(1, false)).toBe(chapterMap(1, false));
    expect(chapterMap(1, false, '2027-01').ground).not.toBe(chapterMap(1, false).ground);
  });
});

describe('la varietat dels mapes', () => {
  it('cap peça no es repeteix massa en un capítol, i n’hi ha moltes de diferents', () => {
    const errors: string[] = [];
    for (const christmas of [false, true])
      for (const c of chapters) {
        const { pieces } = chapterMap(c, christmas);
        const where = `capítol ${c}${christmas ? ' (Nadal)' : ''}`;
        const n = new Map<string, number>();
        for (const p of pieces) n.set(p, (n.get(p) ?? 0) + 1);
        const [id, max] = [...n].sort((a, b) => b[1] - a[1])[0]!;
        if (max > Math.max(3, pieces.length * 0.12)) errors.push(`${where}: ${id} surt ${max} cops de ${pieces.length}`);
        if (n.size < 10) errors.push(`${where}: només ${n.size} peces diferents`);
      }
    expect(errors).toEqual([]);
  }, 60_000);

  it('les decoracions de les escenes hi caben (i si no, es recol·loquen)', () => {
    const errors: string[] = [];
    for (const christmas of [false, true])
      for (const c of chapters) {
        const { sceneTried, sceneLost } = chapterMap(c, christmas);
        if (sceneLost > Math.max(2, sceneTried * 0.05)) errors.push(`capítol ${c}${christmas ? ' (Nadal)' : ''}: es perden ${sceneLost} de ${sceneTried} decoracions`);
      }
    expect(errors).toEqual([]);
  }, 60_000);
});
