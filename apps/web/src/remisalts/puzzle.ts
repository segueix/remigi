// Regles del RemiSalts. Una fitxa és color * 10 + número, i cap fitxa es repeteix.
export interface Level {
  /** Amplada del tauler, que sempre és quadrat. */
  size: number;
  /** Les caselles ocupades, en l'ordre de l'única solució. */
  path: number[];
  /** La fitxa de cada casella del tauler. Un 0 és un buit. */
  tiles: number[];
}

export const colorOf = (tile: number) => Math.floor(tile / 10);
export const numberOf = (tile: number) => tile % 10;

/** Dues fitxes lliguen com al Remigi: mateix número o números seguits d'un color. */
export function links(a: number, b: number) {
  return colorOf(a) === colorOf(b) ? Math.abs(a - b) === 1 : numberOf(a) === numberOf(b);
}

export type Direction = 0 | 1 | 2 | 3;
/** Amunt, dreta, avall i esquerra. */
export const directions: Direction[] = [0, 1, 2, 3];

/** La primera fitxa que queda en una direcció, o -1 si no n'hi ha cap. */
export function firstTile({ size, tiles }: Level, visited: ReadonlySet<number>, from: number, direction: Direction) {
  const step = [-size, 1, size, -1][direction];
  const steps = [Math.floor(from / size), size - 1 - from % size, size - 1 - Math.floor(from / size), from % size][direction];
  for (let i = 1, cell = from + step; i <= steps; i++, cell += step) {
    if (tiles[cell] && !visited.has(cell)) return cell;
  }
  return -1;
}

/** Les caselles on es pot saltar des de l'última del recorregut. */
export function jumps(level: Level, route: readonly number[]) {
  const from = route[route.length - 1];
  const visited = new Set(route);
  return directions.map(d => firstTile(level, visited, from, d))
    .filter(cell => cell >= 0 && links(level.tiles[from], level.tiles[cell]));
}

/** Quants salts del recorregut coincideixen amb la solució. */
export function goodJumps({ path }: Level, route: readonly number[]) {
  const wrong = route.findIndex((cell, i) => cell !== path[i]);
  return (wrong < 0 ? route.length : wrong) - 1;
}

/**
 * Recorre totes les partides possibles des d'una posició. `nodes` compta les
 * posicions visitades i serveix per mesurar com enganyen els camins falsos.
 */
export function search(level: Level, route: readonly number[], limit = Infinity) {
  const total = level.tiles.filter(Boolean).length;
  const current = [...route];
  let solutions = 0, nodes = 0;
  function visit() {
    if (++nodes > limit || solutions > 1) return;
    if (current.length === total) { solutions++; return; }
    for (const cell of jumps(level, current)) {
      current.push(cell);
      visit();
      current.pop();
    }
  }
  visit();
  return { solutions, nodes, complete: nodes <= limit };
}

/** Cada repte es desa com «mida:casella-fitxa …» en base 36, per ordre de solució. */
export function decode(text: string): Level {
  const size = Number(text[0]);
  const tiles: number[] = Array(size * size).fill(0);
  const path: number[] = [];
  for (const [, cell, tile] of text.slice(2).matchAll(/(\w)(\d\d)/g)) {
    path.push(parseInt(cell, 36));
    tiles[parseInt(cell, 36)] = Number(tile);
  }
  return { size, path, tiles };
}

export function encode({ size, path, tiles }: Level) {
  return size + ':' + path.map(cell => cell.toString(36) + String(tiles[cell]).padStart(2, '0')).join('');
}
