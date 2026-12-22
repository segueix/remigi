import levels from './levels';

/** -1 és un buit. Cada fitxa de 0 a 15 representa un únic parell (color, número). */
export type Board = readonly number[];
export const cells = Array.from({ length: 16 }, (_, i) => i);
export const colors = ['blau', 'vermell', 'groc', 'negre'];
export const color = (tile: number) => tile >> 2;
export const numberOf = (tile: number) => 1 + tile % 4;
export const label = (tile: number) => numberOf(tile) + ' ' + colors[color(tile)];
export const COUNT = 55296;
/** Els taulers dels daus van darrere dels diaris. Només tenen una solució. */
export const levelId = (index: number) => COUNT + index;

// 4 files possibles per deixar sense pista. Les columnes, els colors i els números
// tenen cadascun 4 × 3 × 2 assignacions ordenades. La quarta posició queda lliure.
function permutation(index: number) {
  const values = [0, 1, 2, 3];
  return [6, 2, 1].map(step => values.splice(Math.floor(index / step) % values.length, 1)[0]);
}

export function puzzle(id: number): Board {
  if (id >= COUNT) return [...levels[id - COUNT]].map(c => c === '.' ? -1 : parseInt(c, 16));
  const rows = [0, 1, 2, 3].filter(r => r !== id % 4);
  const columns = permutation(Math.floor(id / 4));
  const inks = permutation(Math.floor(id / 96));
  const digits = permutation(Math.floor(id / 2304));
  const board = Array<number>(16).fill(-1);
  rows.forEach((r, i) => { board[4 * r + columns[i]] = 4 * inks[i] + digits[i]; });
  return board;
}

// Pas coprimer amb 55.296 per recórrer tot el banc sense repeticions.
export function dailyId(day: string) {
  const serial = Math.floor(Date.parse(day) / 86400000);
  return ((serial * 19373 + 739) % COUNT + COUNT) % COUNT;
}

export interface Play {
  id: number;
  board: Board;
  history: Board[];
  moves: number;
  elapsedMs: number;
  hints?: number;
  trial?: { board: Board; history: Board[] };
}
export function newPlay(id: number, board = puzzle(id)): Play {
  return { id, board, history: [], moves: 0, elapsedMs: 0 };
}

export function conflict(board: Board) {
  for (let i = 0; i < 16; i++) {
    const t = board[i];
    if (t < 0) continue;
    for (let j = 0; j < i; j++) {
      const other = board[j];
      if (other < 0) continue;
      const line = i >> 2 === j >> 2 ? 'fila ' + (1 + (i >> 2)) : i % 4 === j % 4 ? 'columna ' + (i % 4 + 1) : '';
      if (!line) continue;
      if (color(t) === color(other)) return 'A la ' + line + ' es repetiria el color ' + colors[color(t)] + '.';
      if (numberOf(t) === numberOf(other)) return 'A la ' + line + ' es repetiria el número ' + numberOf(t) + '.';
    }
  }
  return null;
}

export function validBoard(board: Board, start: Board, ponts = false): boolean {
  if (!Array.isArray(board) || board.length !== 16) return false;
  const tiles = board.filter(t => t >= 0);
  return cells.every(i => Number.isInteger(board[i]) && board[i] >= -1 && board[i] < 16 &&
    (start[i] < 0 || board[i] === start[i])) && new Set(tiles).size === tiles.length && (ponts || !conflict(board));
}

export type Source = { rack: number } | { cell: number };
export type Move = { from: Source; to: number | null } | 'undo' | 'reset';

export function change(play: Play, move: Move, bridgeStart?: Board): Play | string {
  const { board, history } = play;
  if (!bridgeStart && !board.includes(-1)) return play;
  if (move === 'undo') return history.length ? { ...play, board: history[history.length - 1], history: history.slice(0, -1) } : play;
  const start = bridgeStart ?? puzzle(play.id);
  if (move === 'reset') {
    const full = [...play.trial?.history ?? [], ...history, board].slice(-80);
    return { ...play, board: start, history: full, trial: undefined };
  }
  const { from, to } = move;
  const src = 'cell' in from ? from.cell : null;
  if ((src !== null && start[src] !== -1) || (to !== null && start[to] !== -1)) return 'Les fitxes amb marc blanc són fixes.';
  const tile = 'rack' in from ? from.rack : board[from.cell];
  if (src === to || !cells.includes(tile) || (src === null && board.includes(tile))) return play;
  const next = [...board];
  if (src !== null) next[src] = to === null ? -1 : board[to];
  if (to !== null) next[to] = tile;
  const error = bridgeStart ? null : conflict(next);
  return error ?? { ...play, board: next, moves: play.moves + 1, history: [...history.slice(-79), board] };
}

/** Cerca totes les continuacions compatibles amb el que ha col·locat el jugador. */
export function solutions(board: Board): Board[] {
  const rows = [0, 0, 0, 0], cols = [0, 0, 0, 0], result: Board[] = [];
  const mask = cells.map(t => (1 << color(t)) | (16 << (t % 4)));
  const work = [...board];
  let used = 0;
  for (const i of cells) {
    const t = board[i];
    if (t < 0) continue;
    if ((used & (1 << t)) || ((rows[i >> 2] | cols[i % 4]) & mask[t])) return [];
    used |= 1 << t;
    rows[i >> 2] |= mask[t];
    cols[i % 4] |= mask[t];
  }
  function visit(index: number, taken: number) {
    const i = work.indexOf(-1, index);
    if (i < 0) { result.push([...work]); return; }
    const r = i >> 2, c = i % 4, forbidden = rows[r] | cols[c];
    for (const t of cells) {
      const bit = 1 << t, m = mask[t];
      if ((taken & bit) || (forbidden & m)) continue;
      work[i] = t;
      rows[r] |= m;
      cols[c] |= m;
      visit(i + 1, taken | bit);
      rows[r] ^= m;
      cols[c] ^= m;
      work[i] = -1;
    }
  }
  visit(0, used);
  return result;
}

/** Una fitxa que barra el pas o la casella amb menys opcions, amb la fitxa que hi va. */
export function hint(board: Board, start: Board): { index: number; tile: number; text: string } {
  const [answer] = solutions(board);
  if (!answer) {
    const placed = cells.filter(i => board[i] >= 0 && start[i] < 0);
    const wrong = placed.find(i => solutions(board.map((t, j) => j === i ? -1 : t)).length);
    return { index: wrong ?? placed[placed.length - 1], tile: -1, text: 'Aquesta fitxa no deixa acabar el tauler. Prova de retornar-la al faristol.' };
  }
  const free = cells.filter(t => !board.includes(t));
  const options = cells.filter(i => board[i] < 0).map(index =>
    ({ index, fits: free.filter(t => !conflict(board.map((old, i) => i === index ? t : old))) }))
    .sort((a, b) => a.fits.length - b.fits.length);
  const only = options.find(o => options.filter(p => p.fits.includes(answer[o.index])).length === 1);
  const { index, fits } = options[0].fits.length > 1 && only ? only : options[0];
  return { index, tile: answer[index], text: fits.length === 1 ? 'Aquí només hi encaixa una fitxa.' :
    only ? 'Busca la fitxa que no encaixa en cap altra casella.' : 'Aquí hi encaixen ' + fits.length + ' fitxes. Prova quina deixa sortida a la resta.' };
}
