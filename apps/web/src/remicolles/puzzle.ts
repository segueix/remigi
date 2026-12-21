import { colorOf, links, numberOf } from '../remisalts/puzzle';

// Regles del RemiColles. Una fitxa és color * 10 + número, com al RemiSalts.
export interface Level {
  cols: number;
  tiles: number[];
  /** L'única manera de repartir totes les fitxes. */
  solution: number[][];
}

export function neighbours({ cols, tiles }: Pick<Level, 'cols' | 'tiles'>, cell: number) {
  const x = cell % cols;
  return [cell - cols, x < cols - 1 ? cell + 1 : -1, cell + cols, x ? cell - 1 : -1]
    .filter(c => c >= 0 && c < tiles.length);
}

/** Un traç és bo si pot ser l'inici d'un grup o d'una escala. Amb tres fitxes ja és una colla. */
export function valid(tiles: number[]) {
  if (tiles.length < 2) return true;
  if (!links(tiles[0], tiles[1])) return false;
  if (colorOf(tiles[0]) === colorOf(tiles[1])) {
    const step = tiles[1] - tiles[0];
    return tiles.every((tile, i) => !i || (tile - tiles[i - 1] === step && colorOf(tile) === colorOf(tiles[0])));
  }
  return tiles.every(tile => numberOf(tile) === numberOf(tiles[0])) && new Set(tiles).size === tiles.length;
}

/** El traç amb una casella més, o null si no hi encaixa. */
export function extend(level: Level, trace: readonly number[], cell: number) {
  if (trace.includes(cell) || (trace.length && !neighbours(level, trace[trace.length - 1]).includes(cell))) return null;
  const next = [...trace, cell];
  return valid(next.map(c => level.tiles[c])) ? next : null;
}

export const keyOf = (cells: readonly number[]) => [...cells].sort((a, b) => a - b).join();
export const sameColla = (a: readonly number[], b: readonly number[]) => keyOf(a) === keyOf(b);

/** Totes les colles possibles amb les caselles lliures. No repeteix les que només canvien d'ordre. */
export function candidates(level: Level, used: ReadonlySet<number> = new Set()) {
  const found = new Map<string, number[]>();
  function grow(trace: number[]) {
    if (trace.length >= 3) found.set(keyOf(trace), trace);
    for (const cell of neighbours(level, trace[trace.length - 1])) {
      const next = used.has(cell) ? null : extend(level, trace, cell);
      if (next) grow(next);
    }
  }
  level.tiles.forEach((_, cell) => { if (!used.has(cell)) grow([cell]); });
  return [...found.values()];
}

/** Compta fins a dues maneres de cobrir el tauler. */
export function countSolutions(level: Level) {
  let count = 0;
  function visit(list: number[][], left: number[]) {
    if (!left.length) { count++; return; }
    let options = list;
    for (const cell of left) {
      const here = list.filter(colla => colla.includes(cell));
      if (here.length < options.length || options === list) options = here;
      if (!here.length) return;
    }
    for (const colla of options) {
      visit(list.filter(other => !other.some(c => colla.includes(c))), left.filter(c => !colla.includes(c)));
      if (count > 1) return;
    }
  }
  visit(candidates(level), level.tiles.map((_, i) => i));
  return count;
}

/** Col·loca les colles obligades. Torna null si alguna fitxa es queda sense colla. */
function force(list: number[][], left: number[]) {
  let steps = 0;
  for (let i = 0; i < left.length;) {
    const here = list.filter(colla => colla.includes(left[i]));
    if (!here.length) return null;
    if (here.length > 1) { i++; continue; }
    steps++;
    const [only] = here;
    list = list.filter(other => !other.some(c => only.includes(c)));
    left = left.filter(c => !only.includes(c));
    i = 0;
  }
  return { list, left, steps };
}

/**
 * Resol com ho faria una persona: primer les fitxes amb una sola colla possible
 * i després descartant una colla quan deixa una altra fitxa sola. Torna quantes
 * colles ha calgut descartar, o null si caldria encadenar hipòtesis.
 */
export function deductions(level: Level) {
  let state = force(candidates(level), level.tiles.map((_, i) => i));
  let discarded = 0;
  while (state?.left.length) {
    const { list, left }: { list: number[][]; left: number[] } = state;
    const wrong = list.find(colla => !force(list.filter(other => !other.some(c => colla.includes(c))),
      left.filter(c => !colla.includes(c))));
    if (!wrong) return null;
    discarded++;
    state = force(list.filter(colla => colla !== wrong), left);
  }
  return state && discarded;
}

/** «columnes:fitxes:solució», amb dues xifres per fitxa i les caselles en base 36. */
export function encode({ cols, tiles, solution }: Level) {
  return [cols, tiles.map(t => String(t).padStart(2, '0')).join(''),
    solution.map(colla => colla.map(c => c.toString(36)).join('')).join('.')].join(':');
}

export function decode(text: string): Level {
  const [cols, tiles, solution] = text.split(':');
  return {
    cols: Number(cols),
    tiles: tiles.match(/../g)!.map(Number),
    solution: solution.split('.').map(colla => [...colla].map(c => parseInt(c, 36))),
  };
}
