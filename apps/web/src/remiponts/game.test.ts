import { expect, it } from 'vitest';
import { cells, change, newPlay, type Board, type Play } from '../remiquatre/game';
import { bridgeStore } from './desat';
import { COUNT, bridges, dailyId, hint, joins, neighbors, puzzle, solution, solved } from './game';

// Resol només a partir dels ponts visibles i les pistes. S’atura a la segona solució.
function countSolutions(start: Board, links: boolean[][]) {
  const board = [...start];
  let total = 0;
  function search(left: number[]) {
    if (!left.length) { total++; return; }
    let at = -1, best = left;
    for (const i of cells) {
      if (board[i] >= 0) continue;
      const options = left.filter(t => neighbors[i].every(j => board[j] < 0 || joins(t, board[j]) === links[i][j]));
      if (!options.length) return;
      if (at === -1 || options.length < best.length) { at = i; best = options; }
    }
    for (const tile of best) {
      board[at] = tile;
      search(left.filter(t => t !== tile));
      board[at] = -1;
      if (total > 1) return;
    }
  }
  search(cells.filter(t => !start.includes(t)));
  return total;
}

it('tots els reptes tenen una única solució, sense cap casella aïllada', () => {
  const seen = new Set<string>();
  for (let id=0; id<COUNT; id++) {
    const answer = solution(id), start = puzzle(id);
    const links = cells.map(i => cells.map(j => neighbors[i].includes(j) && joins(answer[i], answer[j])));
    if (!links.every(row => row.some(Boolean)) || new Set(answer).size !== 16 ||
        start.filter(t => t >= 0).length !== 7 - id%4 || countSolutions(start, links) !== 1)
      throw Error('Tauler invàlid ' + id);
    seen.add(JSON.stringify(bridges(answer)));
  }
  expect(seen.size).toBe(COUNT);
}, 20000);

it('un tauler ple amb errors encara es pot corregir i no puntua', () => {
  const day = '2026-12-19', id = dailyId(day), start = puzzle(id);
  const [a,b] = cells.filter(i => start[i] < 0);
  const board = solution(id);
  [board[a],board[b]] = [board[b],board[a]];
  const play = { ...newPlay(id, start), board, moves: 9 };
  const store = bridgeStore.loadStore(day);
  expect(bridgeStore.record(store,day,play,false).daily).toEqual({});
  expect(hint(board, solution(id)).index).toBe(a);
  const fixed = change(play,{from:{cell:a},to:b},start) as Play;
  expect(solved(fixed.board,id)).toBe(true);
  expect(bridgeStore.record(store,day,fixed,false).daily[day].minimum).toBe(9);
});
