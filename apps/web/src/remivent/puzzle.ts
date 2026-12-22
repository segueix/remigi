// Regles del RemiVent. Una fitxa és color * 10 + número, i cap fitxa es repeteix.
export const EMPTY = 0;
export const ROCK = -1;
/** El que hi ha a cada casella d'un tauler quadrat: buit, pedra o fitxa. */
export type Board = readonly number[];

export interface Level {
  size: number;
  board: Board;
  /** Els vents de la solució més curta. */
  shortest: number;
}

export type Wind = 0 | 1 | 2 | 3;
/** Cap amunt, cap a la dreta, cap avall i cap a l'esquerra. */
export const winds: Wind[] = [0, 1, 2, 3];

export const sizeOf = (board: Board) => Math.sqrt(board.length);
export const tilesLeft = (board: Board) => board.filter(tile => tile > 0).length;

/** Les caselles que formen un grup o una escala de tres fitxes o més en línia recta. */
export function sets(board: Board) {
  const size = sizeOf(board);
  const found = new Set<number>();
  board.forEach((middle, cell) => {
    if (middle <= 0) return;
    const x = cell % size, y = Math.floor(cell / size);
    // Tota combinació més llarga és feta de trios encavalcats.
    for (const [step, inside] of [[1, x > 0 && x < size - 1], [size, y > 0 && y < size - 1]] as const) {
      if (!inside) continue;
      const before = board[cell - step], after = board[cell + step];
      if (before <= 0 || after <= 0) continue;
      const group = before % 10 === middle % 10 && after % 10 === middle % 10;
      const run = Math.abs(middle - before) === 1 && after - middle === middle - before;
      if (group || run) found.add(cell - step).add(cell).add(cell + step);
    }
  });
  return found;
}

/**
 * El vent empeny totes les fitxes fins que topen amb la vora, una pedra o una
 * altra fitxa. Després marxen alhora totes les combinacions. `landed` és el
 * tauler just abans que marxin.
 */
export function blow(board: Board, wind: Wind) {
  const size = sizeOf(board);
  const step = [-size, 1, size, -1][wind];
  const landed: number[] = board.map(tile => tile === ROCK ? ROCK : EMPTY);
  for (let line = 0; line < size; line++) {
    // La primera casella de la línia és la que toca la vora on va el vent.
    const edge = [line, line * size + size - 1, (size - 1) * size + line, line * size][wind];
    let free = edge;
    for (let i = 0, cell = edge; i < size; i++, cell -= step) {
      if (board[cell] === ROCK) free = cell - step;
      else if (board[cell] > 0) {
        landed[free] = board[cell];
        free -= step;
      }
    }
  }
  const gone = sets(landed);
  return {
    landed,
    board: landed.map((tile, cell) => gone.has(cell) ? EMPTY : tile),
    gone,
    moved: landed.some((tile, cell) => tile !== board[cell]),
  };
}

const key = (board: Board) => String.fromCharCode(...board.map(tile => tile + 1));

/**
 * Explora totes les posicions d'on es pot arribar, de menys a més vents.
 * `path` és la solució més curta, o null si no se'n troba cap.
 */
export function search(start: Board, limit = Infinity) {
  if (!tilesLeft(start)) return { path: [] as Wind[], states: 1, complete: true };
  const queue: { board: Board; from: number; wind: Wind }[] = [{ board: start, from: -1, wind: 0 }];
  const seen = new Set([key(start)]);
  for (let i = 0; i < queue.length; i++) {
    for (const wind of winds) {
      const next = blow(queue[i].board, wind);
      if (!next.moved) continue;
      const left = tilesLeft(next.board);
      if (!left) {
        const path = [wind];
        for (let n = i; n > 0; n = queue[n].from) path.unshift(queue[n].wind);
        return { path, states: queue.length, complete: true };
      }
      // Amb una o dues fitxes ja no es pot formar res.
      const id = key(next.board);
      if (left < 3 || seen.has(id)) continue;
      if (queue.length >= limit) return { path: null, states: queue.length, complete: false };
      seen.add(id);
      queue.push({ board: next.board, from: i, wind });
    }
  }
  return { path: null, states: queue.length, complete: true };
}

/** Si encara es pot fer marxar alguna combinació, encara que no serveixi per acabar. */
export function canClear(start: Board) {
  const seen = new Set([key(start)]);
  const queue = [start];
  for (const board of queue) {
    for (const wind of winds) {
      const next = blow(board, wind);
      if (next.gone.size) return true;
      const id = key(next.board);
      if (!seen.has(id)) { seen.add(id); queue.push(next.board); }
    }
  }
  return false;
}

/** Cada nivell és «vents:caselles». Un punt és un buit, un # és una pedra i la resta, fitxes en base 36. */
export function decode(text: string): Level {
  const [shortest, cells] = text.split(':');
  const board = [...cells].map(c => {
    if (c === '.') return EMPTY;
    if (c === '#') return ROCK;
    const id = parseInt(c, 36);
    return Math.floor(id / 9) * 10 + id % 9 + 1;
  });
  return { size: sizeOf(board), board, shortest: Number(shortest) };
}

export function encode({ board, shortest }: Pick<Level, 'board' | 'shortest'>) {
  return shortest + ':' + board.map(tile => tile === EMPTY ? '.' : tile === ROCK ? '#' :
    (Math.floor(tile / 10) * 9 + tile % 10 - 1).toString(36)).join('');
}
