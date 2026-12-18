import { createRng, type Meld } from '@remigi/core';

const isRun = (row: Meld) => row.length >= 2 && row.every(t =>
  t.kind === 'number' && row[0].kind === 'number' && t.color === row[0].color);

/**
 * Només per a la vista. El motor sempre rep les escales de petit a gran.
 * Si hi ha dues escales o més excloem les dues màscares d'un sol sentit.
 * Seguim les fitxes, no el lloc al tauler: si es buida una altra fila o
 * s'allarga l'escala, no es gira. En fusionar-ne dues preval la majoritària.
 */
export function runDirection(initial: readonly Meld[], seed: number) {
  const runs = initial.filter(isRun);
  const variants = 2 ** runs.length;
  const random = createRng(seed)();
  const mask = runs.length > 1 ? 1 + Math.floor(random * (variants - 2)) : Math.floor(random * variants);
  const origins = new Map<string, number>();
  runs.forEach((row, i) => row.forEach(t => origins.set(t.id, i)));

  return (row: Meld): boolean => {
    if (!isRun(row)) return false;
    const counts = runs.map(() => 0);
    for (const tile of row) {
      const i = origins.get(tile.id);
      if (i !== undefined) counts[i]++;
    }
    const most = Math.max(0, ...counts);
    return most > 0 && (mask & (1 << counts.indexOf(most))) !== 0;
  };
}
