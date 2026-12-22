import { boards } from './boards';
import { cells, color, numberOf, type Board } from '../remiquatre/game';

export const COUNT = boards.length;
export const difficulties = ['Inicial', 'Mitjà', 'Difícil', 'Expert'];
export const launchDay = '2026-12-19';
const firstDay = Date.parse(launchDay);
export function dailyId(day: string) {
  const offset = (Date.parse(day) - firstDay) / 86400000;
  return ((offset % COUNT) + COUNT) % COUNT;
}

/** Setanta nivells mitjans i setanta de difícils, trets del final del banc per no repetir els taulers diaris. */
export const levelId = (index: number) => COUNT - 4 * (index % 70 + 31) + 1 + Math.floor(index / 70);

export function solution(id: number) {
  return cells.map(i => parseInt(boards[id][i], 16));
}

export function puzzle(id: number) {
  const mask = parseInt(boards[id].slice(16), 16);
  return solution(id).map((t, i) => mask & (1 << i) ? t : -1);
}

export const joins = (a: number, b: number) => color(a) === color(b) || numberOf(a) === numberOf(b);
export const neighbors = cells.map(i => cells.filter(j =>
  Math.abs((i >> 2) - (j >> 2)) + Math.abs(i % 4 - j % 4) === 1));

export function bridges(answer: Board) {
  return cells.flatMap(i => neighbors[i].filter(j => i < j && joins(answer[i], answer[j])).map(j => ({ i, j })));
}

export const mistakes = (board: Board, answer: Board) => cells.filter(i => board[i] >= 0 && board[i] !== answer[i]);
export const solved = (board: Board, id: number) => !board.includes(-1) && mistakes(board, solution(id)).length === 0;

export function hint(board: Board, answer: Board) {
  const wrong = mistakes(board, answer);
  if (wrong.length) return { index: wrong[0], tile: -1, text: 'Aquesta fitxa impedeix acabar el tauler. Prova de retornar-la al faristol.' };
  const free = cells.filter(t => !board.includes(t));
  const options = cells.filter(i => board[i] < 0).map(index => {
    const near = neighbors[index].filter(j => board[j] >= 0);
    const fits = free.filter(t => near.every(j => joins(t, board[j]) === joins(answer[index], answer[j])));
    return { index, fits };
  }).sort((a,b) => a.fits.length - b.fits.length);
  const forced = options.find(o => o.fits.length === 1);
  if (forced) return { index: forced.index, tile: answer[forced.index], text: 'Només hi encaixa una fitxa. Compara també els costats sense pont.' };
  const only = options.find(o => options.filter(p => p.fits.includes(answer[o.index])).length === 1);
  if (only) return { index: only.index, tile: answer[only.index], text: 'Busca la fitxa que no encaixa en cap altra casella.' };
  return { index: options[0].index, tile: answer[options[0].index], text: 'Hi encaixen ' + options[0].fits.length + ' fitxes. Prova quina deixa sortida a les veïnes.' };
}
