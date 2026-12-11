import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { CHAPTER_LENGTH } from './nivells';
import { chapterMap, chapterRope, glowDefs, nodePos, WORLD_W } from './cami';
import { STORY } from './capitols';
import { REBOST, mesDelCapitol, mesosDeLaHistoria } from './rebost';

/**
 * La galeria per mirar els mapes i les peces (`docs/REMICRACK-MES.md`,
 * «Captures»). Només s'executa si es demana:
 *
 *     GALERIA=/tmp/galeria npx vitest run src/remicrack/galeria.test.ts
 *
 * Escriu `mapes.html` (els capítols de referència, 1, 2, 4, 6, 9, 13 i 17, al costat dels del
 * mes nou, de dia i per Nadal) i `rebost.html` (cada peça del rebost en sis
 * variants, les del mes nou primer). `GALERIA_CAPITOLS=21-30` tria uns altres
 * capítols.
 */
const dir = process.env.GALERIA;
/** Els capítols de referència: el llistó de qualitat dels mapes nous. */
const REFERENCIA = [1, 2, 4, 6, 9, 13, 17] as const;

const seeded = (seed: number) => {
  let s = seed;
  return () => ((s = (s * 9301 + 49297) % 233280) / 233280);
};

function capitol(c: number, christmas: boolean): string {
  const m = chapterMap(c, christmas);
  let nodes = '';
  for (let l = (c - 1) * CHAPTER_LENGTH + 1; l <= c * CHAPTER_LENGTH; l++) {
    const p = nodePos(l);
    nodes += `<rect x="${p.x - 22}" y="${p.y - 22}" width="44" height="44" rx="10" fill="#ffd23f" stroke="#2b2340" stroke-width="3"/><text x="${p.x}" y="${p.y + 8}" font-size="22" text-anchor="middle" font-weight="900" font-family="system-ui">${l}</text>`;
  }
  const h = m.bottom - m.top;
  const ref = (REFERENCIA as readonly number[]).includes(c) ? ' · referència' : '';
  return `<figure><figcaption>${c} · ${m.land.name}${christmas ? ' · Nadal' : ''}${ref}</figcaption><svg width="${WORLD_W * 0.45}" height="${h * 0.45}" viewBox="0 ${m.top} ${WORLD_W} ${h}"><defs>${glowDefs(c)}</defs>${m.ground}${chapterRope(c, c * CHAPTER_LENGTH, christmas)}${nodes}${m.lights}</svg></figure>`;
}

const pagina = (titol: string, cos: string) =>
  `<!doctype html><html lang="ca"><meta charset="utf-8"><title>${titol}</title><style>body{margin:0;padding:12px;background:#1d1830;color:#fff;font:600 14px system-ui}figure{display:inline-block;margin:6px;vertical-align:top}figcaption{margin-bottom:4px}h2{margin:18px 6px 4px}</style><body>${cos}</body></html>`;

function capitolsDemanats(): number[] {
  const demanats = process.env.GALERIA_CAPITOLS;
  if (demanats)
    return demanats.split(',').flatMap((t) => {
      const [a, b] = t.split('-').map(Number) as [number, number?];
      return b ? Array.from({ length: b - a + 1 }, (_, i) => a + i) : [a];
    });
  const darrer = mesosDeLaHistoria().at(-1)!;
  return [...REFERENCIA, ...Array.from({ length: STORY.length }, (_, i) => i + 1).filter((c) => mesDelCapitol(c) === darrer && !(REFERENCIA as readonly number[]).includes(c))];
}

it.runIf(!!dir)('escriu la galeria dels mapes i del rebost', () => {
  mkdirSync(dir!, { recursive: true });
  const caps = capitolsDemanats();
  writeFileSync(join(dir!, 'mapes.html'), pagina('Mapes', `<h2>De dia</h2>${caps.map((c) => capitol(c, false)).join('')}<h2>Nadal</h2>${caps.map((c) => capitol(c, true)).join('')}`));
  const darrer = mesosDeLaHistoria().at(-1)!;
  const peces = [...REBOST].sort((a, b) => Number(b.des === darrer) - Number(a.des === darrer) || Number(!!a.reus) - Number(!!b.reus));
  const fitxes = peces.map((p) => {
    const variants = Array.from({ length: 6 }, (_, i) => `<g transform="translate(${60 + i * 110} 0)">${p.draw(0, 0, seeded(i * 7 + 1), i % 3)}</g>`).join('');
    return `<figure><figcaption>${p.id} · ${p.des}${p.reus ? ' · reaprofitada' : ''} · ${p.terres.join(', ')}</figcaption><svg width="${670 * 1.4}" height="${110 * 1.4}" viewBox="0 -70 670 110" style="background:#8fca6a;border-radius:8px">${variants}</svg></figure><br>`;
  });
  writeFileSync(join(dir!, 'rebost.html'), pagina('El rebost de peces', fitxes.join('')));
  expect(caps.length).toBeGreaterThan(0);
});
