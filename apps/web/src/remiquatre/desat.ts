import { isDayKey } from '../dia/daily';
import { COUNT, dailyId, puzzle, validBoard, type Board, type Play } from './game';

export const STORE_KEY = 'remigi:remiquatre:v1';
export interface Result {
  board: Board;
  moves: number;
  seconds: number;
  minimum: number;
  hints: number;
}
export interface Store {
  daily: Record<string, Result>;
  play: Play | null;
  random: Play | null;
  randomWins: number;
  sound: boolean;
  sortByNumber: boolean;
}

const valid = (n: number) => Number.isSafeInteger(n) && n >= 0;
interface Rules {
  key: string;
  count: number;
  dailyId(day: string): number;
  puzzle(id: number): Board;
  solved(board: Board, id: number): boolean;
}

export function makeStore({ key, count, dailyId, puzzle, solved }: Rules) {
  const ponts = key !== STORE_KEY;
  const minimum = (id: number) => puzzle(id).filter(t => t < 0).length;

  function readPlay(p?: Play | null) {
    if (!p || !valid(p.id) || p.id >= count || !valid(p.moves) || !valid(p.elapsedMs) || !valid(p.hints ?? 0)) return null;
    const start = puzzle(p.id);
    const ok = (b: Board) => validBoard(b, start, ponts);
    const historyOK = (h: Board[]) => Array.isArray(h) && h.length <= 80 && h.every(b => ok(b) && !solved(b, p.id));
    if (!ok(p.board) || !historyOK(p.history) || p.moves < p.board.filter(t => t >= 0).length - (16 - minimum(p.id))) return null;
    if (p.trial && (!ponts || !ok(p.trial.board) || solved(p.trial.board, p.id) || !historyOK(p.trial.history))) return null;
    return p;
  }

  function loadStore(today: string): Store {
    let data: Partial<Store> = {};
    try { data = JSON.parse(localStorage.getItem(key) ?? '{}') ?? {}; } catch { /* Sense desat */ }
    const daily: Record<string, Result> = {};
    for (const [day, r] of Object.entries(data.daily ?? {})) {
      if (!isDayKey(day) || !r || !valid(r.moves) || !valid(r.seconds) || !r.seconds) continue;
      const id = dailyId(day);
      if (!Number.isInteger(id) || r.moves < minimum(id) || !validBoard(r.board, puzzle(id), ponts) || !solved(r.board, id)) continue;
      daily[day] = { board: r.board, moves: r.moves, seconds: r.seconds, minimum: minimum(id), hints: ponts && valid(r.hints) ? r.hints : 0 };
    }
    const play = readPlay(data.play);
    const random = readPlay(data.random);
    return {
      sound: data.sound !== false, sortByNumber: data.sortByNumber === true, daily,
      play: play && !daily[today] && play.id === dailyId(today) && !solved(play.board, play.id) ? play : null,
      random: random?.id === dailyId(today) ? null : random,
      randomWins: data.randomWins && valid(data.randomWins) ? data.randomWins : 0,
    };
  }

  function saveStore(store: Store) {
    try { localStorage.setItem(key, JSON.stringify(store)); } catch { /* Continua en memòria. */ }
  }

  function record(store: Store, day: string, play: Play, practice: boolean): Store {
    const done = solved(play.board, play.id);
    if (practice) return { ...store, random: play, randomWins: store.randomWins + (done ? 1 : 0) };
    if (store.daily[day] || play.id !== dailyId(day)) return store;
    if (!done) return { ...store, play };
    const result: Result = {
      board: play.board, moves: play.moves, seconds: Math.max(1, Math.ceil(play.elapsedMs / 1000)),
      minimum: minimum(play.id), hints: play.hints ?? 0,
    };
    return { ...store, play: null, daily: { ...store.daily, [day]: result } };
  }
  return { loadStore, saveStore, record, dailyId, puzzle, solved, count };
}

export const fourStore = makeStore({
  key: STORE_KEY, count: COUNT, dailyId, puzzle, solved: board => !board.includes(-1),
});
export const { loadStore, saveStore, record } = fourStore;
