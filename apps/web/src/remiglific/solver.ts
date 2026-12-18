import { MAX_NUMBER, TILE_TOTAL, bit, hasBit, indexesOf, maskOf, popcount } from './fitxes';

/*
 * El cercador exacte del RemiGlífic: diu si un conjunt de fitxes (una màscara
 * de 32 bits) es pot repartir sencer en combinacions legals.
 *
 * Es fa servir fora del navegador (el validador i el generador de catàlegs) i
 * a les proves. El joc no el necessita: les jugades es validen amb les regles
 * (`partida.ts`) i les pistes surten de la solució del catàleg.
 *
 * Totes les combinacions possibles amb una sola còpia de cada fitxa:
 * - grups: per a cada número, els quatre de tres colors i el de quatre (5 × 8 = 40);
 * - escales: per a cada color, totes les de 3 a 8 números seguits (21 × 4 = 84).
 * El 8 i l'1 no són consecutius.
 *
 * La cerca pren la fitxa més petita que queda i prova cada combinació que la
 * conté i cap dins del conjunt. Es desa el resultat de cada conjunt (memòria
 * cau per màscara), de manera que el mateix subproblema no es resol dues
 * vegades. Les màscares fan servir el bit 31: sempre es tornen sense signe.
 */

export interface MeldMask {
  mask: number;
  kind: 'group' | 'run';
}

function buildMelds(): MeldMask[] {
  const melds: MeldMask[] = [];
  for (let value = 1; value <= MAX_NUMBER; value++) {
    const tiles = [0, 1, 2, 3].map((color) => color * MAX_NUMBER + value - 1);
    melds.push({ mask: maskOf(tiles), kind: 'group' });
    for (let skip = 0; skip < 4; skip++) melds.push({ mask: maskOf(tiles.filter((_, i) => i !== skip)), kind: 'group' });
  }
  for (let color = 0; color < 4; color++) {
    for (let start = 1; start <= MAX_NUMBER - 2; start++) {
      for (let end = start + 2; end <= MAX_NUMBER; end++) {
        const tiles: number[] = [];
        for (let v = start; v <= end; v++) tiles.push(color * MAX_NUMBER + v - 1);
        melds.push({ mask: maskOf(tiles), kind: 'run' });
      }
    }
  }
  return melds;
}

/** Les 124 combinacions legals. */
export const ALL_MELDS: readonly MeldMask[] = buildMelds();

/** Les combinacions que contenen cada fitxa. */
const MELDS_WITH: readonly (readonly MeldMask[])[] = Array.from({ length: TILE_TOTAL }, (_, i) =>
  ALL_MELDS.filter((m) => hasBit(m.mask, i)),
);

const isSubset = (sub: number, set: number) => ((sub & ~set) >>> 0) === 0;
const lowestIndex = (mask: number) => 31 - Math.clz32(mask & -mask);

/** Al faristol hi ha un grup o una escala, encara que sobri una fitxa o estiguin desordenades. */
export function hasRackMeld(rack: readonly number[]): boolean {
  const mask = maskOf(rack);
  return ALL_MELDS.some((meld) => isSubset(meld.mask, mask));
}

export interface Solver {
  /** Es pot repartir tot el conjunt en combinacions legals? */
  canPartition(mask: number): boolean;
  /** Un repartiment possible (màscares de combinacions), o null. */
  partition(mask: number): number[] | null;
  /** Conjunts diferents resolts fins ara (la mida de la memòria cau). */
  readonly cacheSize: number;
}

export function createSolver(): Solver {
  const memo = new Map<number, boolean>();
  memo.set(0, true);
  const can = (mask: number): boolean => {
    const known = memo.get(mask);
    if (known !== undefined) return known;
    let ok = false;
    if (popcount(mask) >= 3) {
      const first = lowestIndex(mask);
      for (const meld of MELDS_WITH[first]) {
        if (isSubset(meld.mask, mask) && can((mask & ~meld.mask) >>> 0)) {
          ok = true;
          break;
        }
      }
    }
    memo.set(mask, ok);
    return ok;
  };
  return {
    canPartition: (mask) => can(mask >>> 0),
    partition(mask) {
      let rest = mask >>> 0;
      if (!can(rest)) return null;
      const out: number[] = [];
      while (rest) {
        const first = lowestIndex(rest);
        const meld = MELDS_WITH[first].find((m) => isSubset(m.mask, rest) && can((rest & ~m.mask) >>> 0))!;
        out.push(meld.mask);
        rest = (rest & ~meld.mask) >>> 0;
      }
      return out;
    },
    get cacheSize() {
      return memo.size;
    },
  };
}

/** Les parelles de fitxes del faristol que, afegides a la taula, deixen un repartiment legal. */
export function validPairs(solver: Solver, boardMask: number, rack: readonly number[]): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i < rack.length; i++) {
    for (let j = i + 1; j < rack.length; j++) {
      if (solver.canPartition((boardMask | bit(rack[i]) | bit(rack[j])) >>> 0)) out.push([rack[i], rack[j]]);
    }
  }
  return out;
}

/** És una combinació legal (com a conjunt)? */
export function isMeldMask(mask: number): boolean {
  return ALL_MELDS.some((m) => m.mask === mask >>> 0);
}

export { indexesOf };

/** Cada repartiment surt una sola vegada, al marge de l'ordre de les files. */
export function* partitions(solver: Solver, mask: number): Generator<number[]> {
  if (!mask) {
    yield [];
    return;
  }
  for (const { mask: meld } of MELDS_WITH[lowestIndex(mask)]) {
    if (!isSubset(meld, mask)) continue;
    const rest = (mask & ~meld) >>> 0;
    if (solver.canPartition(rest)) {
      for (const other of partitions(solver, rest)) yield [meld, ...other];
    }
  }
}

/** Només cal buscar una segona solució per descartar l'enigma. */
export function uniquePartition(solver: Solver, mask: number): boolean {
  const options = partitions(solver, mask);
  return !options.next().done && !!options.next().done;
}

/** L'esquer almenys forma un grup o escala amb fitxes que hi ha a taula. */
export function plausible(board: number, tile: number): boolean {
  return MELDS_WITH[tile].some((meld) => isSubset(meld.mask, board | bit(tile)));
}
