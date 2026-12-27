import { valid } from '../remicolles/puzzle';

// Regles del RemiMoll. Una fitxa és color * 10 + número, i cap fitxa es repeteix.

/** On va una fitxa que no es carrega a cap vaixell. */
export const DOCK = -1;

export interface Level {
  /** Les fitxes per ordre d'arribada. */
  queue: readonly number[];
  /** Quantes places té cada vaixell, per ordre d'arribada. */
  ships: readonly number[];
  /** Quants vaixells hi ha amarrats alhora. */
  moorings: number;
  /** Quantes fitxes es poden deixar al moll. */
  berths: number;
}

export interface State {
  /** Quantes fitxes de la cua ja s'han fet servir. La següent és la que toca. */
  next: number;
  /** On amarra cada vaixell, o -1 si encara no ha arribat. */
  spots: readonly number[];
  /** La càrrega de cada vaixell. Quan és ple, salpa. */
  cargo: readonly (readonly number[])[];
  /** Les fitxes del moll, amb un 0 als llocs lliures. */
  dock: readonly number[];
}

/** Una fitxa, la que arriba o una del moll, i a quin amarrador va. */
export interface Move { tile: number; to: number }

const numbers = Array.from({ length: 36 }, (_, i) => Math.floor(i / 9) * 10 + i % 9 + 1);
/** Tots els grups i les escales que omplen un vaixell de tres o de quatre places. */
const sets: Record<number, number[][]> = Object.fromEntries([3, 4].map(size => [size, [
  ...numbers.map(first => Array.from({ length: size }, (_, i) => first + i)).filter(set => set.every(tile => numbers.includes(tile)) && valid(set)),
  ...Array.from({ length: 9 }, (_, i) => [1, 11, 21, 31].map(tile => tile + i))
    .flatMap(group => size === 4 ? [group] : group.map(out => group.filter(tile => tile !== out))),
]]));

/** Si una fitxa pot anar en un vaixell: amb les que hi falten encara ha de poder fer un grup o una escala. */
export const fits = (size: number, cargo: readonly number[], tile: number) =>
  sets[size].some(set => set.includes(tile) && cargo.every(other => set.includes(other)));

export const begin = ({ ships, moorings, berths }: Level): State => ({
  next: 0, spots: ships.map((_, i) => i < moorings ? i : -1), cargo: ships.map(() => []), dock: Array(berths).fill(0),
});
export const isDone = ({ queue }: Level, { next, dock }: State) => next === queue.length && dock.every(tile => !tile);

/** La mateixa llista amb un valor canviat. */
const put = <T,>(list: readonly T[], at: number, value: T) => list.map((old, i) => i === at ? value : old);

/** El vaixell que hi ha en un amarrador, o -1 si és buit. */
export const shipAt = ({ ships }: Level, { spots, cargo }: State, mooring: number) =>
  spots.findIndex((spot, ship) => spot === mooring && cargo[ship].length < ships[ship]);

/** El tauler després d'un moviment, o null si no es pot fer. */
export function step(level: Level, state: State, { tile, to }: Move): State | null {
  const arriving = level.queue[state.next] === tile, berth = state.dock.indexOf(tile);
  if (!tile || (!arriving && berth < 0)) return null;
  const next = state.next + Number(arriving);
  if (to === DOCK) {
    const free = state.dock.indexOf(0);
    return arriving && free >= 0 ? { ...state, next, dock: put(state.dock, free, tile) } : null;
  }
  const ship = shipAt(level, state, to);
  if (ship < 0 || !fits(level.ships[ship], state.cargo[ship], tile)) return null;
  const cargo = put(state.cargo, ship, [...state.cargo[ship], tile]);
  // Quan un vaixell és ple, el primer que espera n'ocupa el lloc.
  const waiting = cargo[ship].length === level.ships[ship] ? state.spots.indexOf(-1) : -1;
  return {
    next, cargo, spots: waiting < 0 ? state.spots : put(state.spots, waiting, to),
    dock: arriving ? state.dock : put(state.dock, berth, 0),
  };
}

/** L'estat després d'uns moviments. Tots han de ser bons. */
export const replay = (level: Level, moves: readonly Move[], from = begin(level)) =>
  moves.reduce((state, move) => step(level, state, move)!, from);

const sorted = (tiles: readonly number[]) => [...tiles].sort((a, b) => a - b);
/** Un text per a cada situació, sigui quin sigui l'amarrador o el lloc del moll. */
export function keyOf(level: Level, state: State) {
  const docked = level.ships.flatMap((size, ship) => state.spots[ship] >= 0 && state.cargo[ship].length < size ? [size + ':' + sorted(state.cargo[ship])] : []);
  return [state.next, state.spots.filter(spot => spot < 0).length, docked.sort().join(';'), sorted(state.dock)].join('|');
}

/** Tots els moviments. Dos vaixells iguals només hi surten una vegada. */
export function moves(level: Level, state: State): Move[] {
  const looks = Array.from({ length: level.moorings }, (_, mooring) => {
    const ship = shipAt(level, state, mooring);
    return ship < 0 ? '' : level.ships[ship] + ':' + sorted(state.cargo[ship]);
  });
  const moorings = looks.flatMap((look, i) => look && looks.indexOf(look) === i ? [i] : []);
  const arriving = level.queue[state.next];
  return [...arriving ? [arriving] : [], ...state.dock.filter(tile => tile)]
    .flatMap(tile => [...moorings, ...tile === arriving ? [DOCK] : []].map(to => ({ tile, to })))
    .filter(move => step(level, state, move));
}

const known = new Map<string, boolean>();
/** Si les fitxes es poden repartir entre els vaixells, sense mirar en quin ordre arriben. */
function shares(started: readonly { size: number; cargo: readonly number[] }[], rest: readonly number[]): boolean {
  const [ship, ...others] = [...started].sort((a, b) => b.cargo.length - a.cargo.length || a.size - b.size || (a.cargo[0] ?? 0) - (b.cargo[0] ?? 0));
  if (!ship) return !rest.length;
  const key = [ship, ...others].map(({ size, cargo }) => size + ':' + sorted(cargo)).join(';') + '|' + sorted(rest);
  const before = known.get(key);
  if (before !== undefined) return before;
  const possible = sets[ship.size].some(set => ship.cargo.every(tile => set.includes(tile)) && set.every(tile => ship.cargo.includes(tile) || rest.includes(tile))
    && shares(others, rest.filter(tile => !set.includes(tile))));
  known.set(key, possible);
  return possible;
}
/** Si encara es poden omplir tots els vaixells, sense comptar l'ordre d'arribada ni els llocs del moll. */
export const canFinish = ({ queue, ships }: Level, { next, cargo, dock }: State) =>
  shares(ships.flatMap((size, i) => cargo[i].length < size ? [{ size, cargo: cargo[i] }] : []), [...queue.slice(next), ...dock.filter(tile => tile)]);

/** Els moviments per acabar, o null si ja no es pot. `states` és el que ha costat de trobar. */
export function solve(level: Level, from: State) {
  const seen = new Set<string>();
  function visit(state: State): Move[] | null {
    if (isDone(level, state)) return [];
    const key = keyOf(level, state);
    if (seen.has(key)) return null;
    seen.add(key);
    if (!canFinish(level, state)) return null;
    // Primer els vaixells a mitges, després els buits i al final el moll.
    const order = ({ to }: Move) => to === DOCK ? 9 : -state.cargo[shipAt(level, state, to)].length;
    for (const move of moves(level, state).sort((a, b) => order(a) - order(b))) {
      const rest = visit(step(level, state, move)!);
      if (rest) return [move, ...rest];
    }
    return null;
  }
  const way = visit(from);
  return { way, states: seen.size };
}

/** Amarradors, llocs del moll, les places dels vaixells i les fitxes en base 36: nou números per color. */
export function decode(text: string): Level {
  const [head, queue] = text.split(':');
  return {
    moorings: Number(head[0]), berths: Number(head[1]), ships: [...head.slice(2)].map(Number),
    queue: [...queue].map(c => numbers[parseInt(c, 36)]),
  };
}
export const encode = ({ queue, ships, moorings, berths }: Level) =>
  `${moorings}${berths}${ships.join('')}:${queue.map(tile => numbers.indexOf(tile).toString(36)).join('')}`;
