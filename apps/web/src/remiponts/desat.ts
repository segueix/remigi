import { makeStore } from '../remiquatre/desat';
import { COUNT, dailyId, hint, levelId, puzzle, solution, solved } from './game';

export const STORE_KEY = 'remigi:remiponts:v1';
export const bridgeStore = makeStore({
  key: STORE_KEY, game: 'remiponts', count: COUNT, dailyId, levelId, puzzle, solved, hint: (board, id) => hint(board, solution(id)),
});
export const { loadStore } = bridgeStore;
