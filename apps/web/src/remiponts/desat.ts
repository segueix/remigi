import { makeStore } from '../remiquatre/desat';
import { COUNT, dailyId, puzzle, solved } from './game';

export const STORE_KEY = 'remigi:remiponts:v1';
export const bridgeStore = makeStore({ key: STORE_KEY, count: COUNT, dailyId, puzzle, solved });
export const { loadStore } = bridgeStore;
