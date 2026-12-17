import { popcount } from './fitxes';

/**
 * Una fila inicial es pot conservar en una sola fila final i viceversa.
 * Maximitzem les fitxes que es queden al seu lloc amb un aparellament de
 * les quatre files. La resta es mou exactament una vegada (es permeten
 * combinacions provisionals). Les dues aportacions del faristol van a part.
 */
export function transferPlan(before: readonly number[], after: readonly number[]) {
  let kept = 0;
  let best = 0;
  function search(row: number, used: number, same: number) {
    if (row === before.length) {
      const count = popcount(same);
      if (count > best) {
        best = count;
        kept = same >>> 0;
      }
      return;
    }
    for (let j = 0; j < after.length; j++) {
      const common = before[row] & after[j];
      if (common && !(used & (1 << j))) search(row + 1, used | (1 << j), same | common);
    }
    search(row + 1, used, same);
  }
  search(0, 0, 0);
  const old = before.reduce((mask, m) => mask | m, 0);
  return { moved: (old & ~kept) >>> 0, minimum: popcount(old) - best + 2 };
}
