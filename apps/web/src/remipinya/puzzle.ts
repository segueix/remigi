// Regles del RemiPinya. Una fitxa és color * 10 + número, i cap fitxa es repeteix.
export interface Scale {
  tile: number;
  /** La filera, de dalt a baix. */
  row: number;
  /** La posició dins de la filera, en mitges fitxes. */
  x: number;
}

export interface Level {
  scales: Scale[];
  /** Les fitxes que en tapen cada una: les dues que té a sota, a mitja fitxa. */
  covers: number[][];
  /** Els llocs del faristol. */
  slots: number;
  /** Amplada de la pinya, en fitxes. */
  cols: number;
  rows: number;
}

/** El que porta jugat: què s'ha agafat i què hi ha al faristol, per ordre d'arribada. */
export interface State {
  taken: ReadonlySet<number>;
  rack: readonly number[];
}
export const start: State = { taken: new Set(), rack: [] };

export const isFree = ({ covers }: Level, { taken }: State, i: number) =>
  !taken.has(i) && covers[i].every(over => taken.has(over));
export const freeScales = (level: Level, state: State) =>
  level.scales.flatMap((_, i) => isFree(level, state, i) ? [i] : []);
export const isFull = ({ slots }: Level, { rack }: State) => rack.length >= slots;
export const isDone = ({ scales }: Level, { taken, rack }: State) => taken.size === scales.length && !rack.length;

/**
 * Les fitxes del faristol que marxen amb la que hi acaba d'arribar: el grup del
 * seu número i l'escala més llarga del seu color, si en tenen tres o més.
 */
export function sets(rack: readonly number[], arrived: number) {
  const group = rack.filter(tile => tile % 10 === arrived % 10);
  let low = arrived, high = arrived;
  while (rack.includes(low - 1)) low--;
  while (rack.includes(high + 1)) high++;
  const run = rack.filter(tile => tile >= low && tile <= high);
  return new Set([group, run].filter(set => set.length > 2).flat());
}

/** Agafa una fitxa lliure. `landed` és el faristol just abans que marxi res. */
export function take({ scales }: Level, { taken, rack }: State, i: number) {
  const { tile } = scales[i];
  const landed = [...rack, tile];
  const gone = sets(landed, tile);
  return { state: { taken: new Set(taken).add(i), rack: landed.filter(t => !gone.has(t)) } as State, landed, gone };
}

/** Quantes fitxes del faristol poden anar amb aquesta. */
export const partners = (rack: readonly number[], tile: number) => rack.filter(t => t % 10 === tile % 10 ||
  Math.floor(t / 10) === Math.floor(tile / 10) && Math.abs(t - tile) < 3).length;

/**
 * Busca una manera d'acabar. Prova primer el que fa marxar fitxes i després el
 * que lliga amb el faristol. Si no en troba cap, `complete` diu si ho ha mirat tot.
 */
export function solve(level: Level, from: State, limit = 20_000) {
  const seen = new Set<string>();
  const path: number[] = [];
  let nodes = 0;
  function visit(state: State): boolean {
    if (isDone(level, state)) return true;
    if (isFull(level, state) || nodes >= limit) return false;
    // El que ja ha marxat no compta: només importa què queda i què hi ha al faristol.
    const key = [...state.taken].sort((a, b) => a - b).join() + '|' + [...state.rack].sort((a, b) => a - b).join();
    if (seen.has(key)) return false;
    seen.add(key);
    nodes++;
    const options = freeScales(level, state).map(i => {
      const next = take(level, state, i);
      return { i, next, value: next.gone.size * 10 + partners(state.rack, level.scales[i].tile) };
    }).sort((a, b) => b.value - a.value);
    for (const { i, next } of options) {
      path.push(i);
      if (visit(next.state)) return true;
      path.pop();
    }
    return false;
  }
  const solved = visit(from);
  return { path: solved ? path : null, nodes, complete: solved || nodes < limit };
}

/**
 * Cada nivell és «llocs:filera/filera/…». A cada filera hi ha un caràcter per
 * mitja fitxa: un punt és un buit i la resta, on comença una fitxa en base 36.
 */
export function decode(text: string): Level {
  const [slots, body] = text.split(':');
  const lines = body.split('/');
  const scales = lines.flatMap((line, row) => [...line].flatMap((c, x) => {
    if (c === '.') return [];
    const id = parseInt(c, 36);
    return [{ tile: Math.floor(id / 9) * 10 + id % 9 + 1, row, x }];
  }));
  return {
    scales,
    covers: scales.map(({ row, x }) => scales.flatMap((s, i) => s.row === row + 1 && Math.abs(s.x - x) === 1 ? [i] : [])),
    slots: Number(slots),
    cols: Math.max(...lines.map(line => line.length + 1)) / 2,
    rows: lines.length,
  };
}

export function encode({ scales, slots, rows }: Pick<Level, 'scales' | 'slots' | 'rows'>) {
  return slots + ':' + Array.from({ length: rows }, (_, row) => {
    const line: string[] = [];
    for (const { tile, row: r, x } of scales) if (r === row) line[x] = (Math.floor(tile / 10) * 9 + tile % 10 - 1).toString(36);
    return Array.from(line, c => c ?? '.').join('');
  }).join('/');
}
