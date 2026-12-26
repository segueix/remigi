import { neighbours, valid } from '../remicolles/puzzle';
import { links } from '../remisalts/puzzle';

// Regles del RemiEruga. Una fitxa és color * 10 + número, i cap fitxa es repeteix.

export const MUSHROOM = -1;

export interface Level {
  cols: number;
  /** El que hi ha a cada casella: una fitxa, un 0 si és buida o un bolet. */
  cells: readonly number[];
  /** On comença el cap de l'eruga. */
  start: number;
}

/** Com va la partida. L'eruga ocupa una casella pel cap i una per cada fitxa que porta. */
export interface State {
  /** Les caselles de l'eruga, del cap a la cua. */
  path: readonly number[];
  /** Les fitxes que porta, de la que s'acaba de menjar a la més antiga. */
  body: readonly number[];
  /** Les fitxes que queden al tauler, amb un 0 a les altres caselles. */
  left: readonly number[];
}

export const begin = ({ cells, start }: Level): State => ({ path: [start], body: [], left: cells.map(tile => Math.max(0, tile)) });
export const isDone = ({ body, left }: State) => !body.length && left.every(tile => !tile);

/** Si tres fitxes, en aquest ordre, fan un grup o una escala. */
export const digests = (tiles: readonly number[]) => tiles.length === 3 && valid([...tiles]) && links(tiles[1], tiles[2]);

const paths = new WeakMap<Level, number[][]>();
/** A quines caselles es pot anar des de cadascuna, sense comptar on és l'eruga. */
function waysOf(level: Level) {
  let ways = paths.get(level);
  if (!ways) {
    const { cols, cells } = level, tiles = [...cells];
    ways = cells.map((_, cell) => neighbours({ cols, tiles }, cell).filter(to => cells[to] !== MUSHROOM));
    paths.set(level, ways);
  }
  return ways;
}

/** Una passa del cap a una casella del costat, o null si no s'hi pot anar. */
export function step(level: Level, { path, body, left }: State, to: number): State | null {
  if (!waysOf(level)[path[0]].includes(to)) return null;
  if (left[to]) {
    // El cap entra a la casella de la fitxa, que queda al lloc d'on ve. La resta del cos no es mou.
    const eaten = [left[to], ...body];
    const rest = digests(eaten.slice(0, 3)) ? eaten.slice(3) : eaten;
    return { path: [to, ...path].slice(0, rest.length + 1), body: rest, left: left.map((tile, cell) => cell === to ? 0 : tile) };
  }
  // La casella de la cua queda lliure alhora, però amb una sola fitxa s'hauria de girar sobre ella mateixa.
  const part = path.indexOf(to);
  if (part >= 0 && (part < path.length - 1 || part === 1)) return null;
  return { path: [to, ...path.slice(0, -1)], body, left };
}

/** L'estat després d'unes passes. Totes han de ser bones. */
export const replay = (level: Level, route: readonly number[], from = begin(level)) =>
  route.reduce((state, to) => step(level, state, to)!, from);

const numbers = Array.from({ length: 36 }, (_, i) => Math.floor(i / 9) * 10 + i % 9 + 1);
/** Les altres dues fitxes de cada grup o escala de tres on pot anar una fitxa, sigui quin sigui l'ordre. */
const partners = new Map(numbers.map(tile => [tile, numbers.flatMap((a, i) => numbers.slice(i + 1)
  .filter(b => a !== tile && b !== tile && digests([tile, a, b].sort((x, y) => x - y))).map(b => [a, b]))]));

const known = new Map<string, boolean>();
/**
 * Si les fitxes encara es poden repartir totes en grups i escales de tres, sense mirar
 * els camins. Les que porta l'eruga només poden acabar amb la del costat o amb dues de noves.
 */
export function canFinish(body: readonly number[], left: readonly number[]): boolean {
  // Un sol número per a cada conjunt de fitxes, sigui quin sigui l'ordre.
  let key = '', sum = 0;
  for (const tile of left) if (tile) sum += 2 ** tile;
  for (const tile of body) key += tile + ',';
  key += sum;
  const before = known.get(key);
  if (before !== undefined) return before;
  const rest = left.filter(tile => tile).sort((a, b) => a - b);
  const without = (...gone: number[]) => rest.filter(tile => !gone.includes(tile));
  const last = body[body.length - 1], above = body[body.length - 2];
  const possible =
    !body.length ? !rest.length || partners.get(rest[0])!.some(pair => pair.every(tile => rest.includes(tile)) && canFinish([], without(rest[0], ...pair))) :
      (body.length > 1 && rest.some(tile => digests([last, above, tile]) && canFinish(body.slice(0, -2), without(tile)))) ||
      partners.get(last)!.some(pair => pair.every(tile => rest.includes(tile))
        && (digests([last, ...pair]) || digests([last, pair[1], pair[0]])) && canFinish(body.slice(0, -1), without(...pair)));
  known.set(key, possible);
  return possible;
}

interface Walk { path: readonly number[]; way: readonly number[] }

/**
 * Les posicions on pot arribar l'eruga sense menjar i, des de cadascuna, les fitxes que té
 * a tocar. Amb `first`, s'atura a la primera fitxa.
 */
function wander(level: Level, { path: from, left }: State, first = false) {
  const near = waysOf(level), size = from.length;
  // El cap i cap a on gira cada tros del cos: un sol nombre per a cada posició.
  const keyOf = (path: readonly number[]) => {
    let key = path[0];
    for (let i = 1; i < size; i++) {
      const turn = path[i] - path[i - 1];
      key = key * 4 + (turn === 1 ? 0 : turn === -1 ? 1 : turn > 0 ? 2 : 3);
    }
    return key;
  };
  const seen = new Set([keyOf(from)]);
  const walks: Walk[] = [{ path: from, way: [] }];
  const bites: Walk[] = [];
  for (const { path, way } of walks) {
    for (const to of near[path[0]]) {
      if (left[to]) {
        bites.push({ path, way: [...way, to] });
        if (first) return { walks, bites };
        continue;
      }
      const part = path.indexOf(to);
      if (part >= 0 && (part < size - 1 || part === 1)) continue;
      const next = [to, ...path.slice(0, -1)], key = keyOf(next);
      if (seen.has(key)) continue;
      seen.add(key);
      walks.push({ path: next, way: [...way, to] });
    }
  }
  return { walks, bites };
}

/** Totes les maneres de fer el mos següent, de la més propera a la més llunyana. */
export function explore(level: Level, from: State) {
  const { walks, bites } = wander(level, from);
  return { walks, bites: bites.map(({ path, way }) => {
    const to = way[way.length - 1];
    return { tile: from.left[to], way, state: step(level, { ...from, path }, to)! };
  }) };
}

/** Si l'eruga encara pot arribar a alguna fitxa. */
export const canBite = (level: Level, state: State) => wander(level, state, true).bites.length > 0;

/** El camí més curt fins a una casella, sense menjar res abans d'arribar-hi. */
export function wayTo(level: Level, from: State, cell: number) {
  const { walks, bites } = wander(level, from);
  return (from.left[cell] ? bites : walks).find(({ way }) => way[way.length - 1] === cell)?.way ?? null;
}

/** Les passes per acabar des d'on és l'eruga, o null si ja no es pot. `states` és el que ha costat de trobar. */
export function solve(level: Level, from: State, most = Infinity) {
  const dead = new Set<string>();
  let states = 0;
  function visit(state: State): number[] | null {
    if (isDone(state)) return [];
    if (states > most || !canFinish(state.body, state.left)) return null;
    const key = state.path.join() + '|' + state.body.join() + '|' + state.left.join('');
    if (dead.has(key)) return null;
    dead.add(key);
    const { walks, bites } = explore(level, state);
    states += walks.length;
    // Primer les fitxes que lliguen amb l'última: solen portar abans a la solució.
    const [last] = state.body;
    for (const { state: next, way } of last ? [...bites.filter(b => links(last, b.tile)), ...bites.filter(b => !links(last, b.tile))] : bites) {
      const rest = visit(next);
      if (rest) return [...way, ...rest];
    }
    return null;
  }
  const way = visit(from);
  return { way, states };
}

/** Amplada, casella de sortida i un caràcter per casella. Les fitxes van en base 36: nou números per color. */
export function decode(text: string): Level {
  const cells = [...text.slice(2)].map(c => {
    if (c === '.') return 0;
    if (c === '#') return MUSHROOM;
    const id = parseInt(c, 36);
    return Math.floor(id / 9) * 10 + id % 9 + 1;
  });
  return { cols: Number(text[0]), start: parseInt(text[1], 36), cells };
}
export const encode = ({ cols, start, cells }: Level) => cols + start.toString(36) + cells.map(tile =>
  tile === MUSHROOM ? '#' : tile ? (Math.floor(tile / 10) * 9 + tile % 10 - 1).toString(36) : '.').join('');
