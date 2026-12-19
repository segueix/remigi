import { isDayKey } from '../dia/daily';
import { COUNT, dailyId, puzzle, validBoard, type Board, type Play } from './game';

export const STORE_KEY = 'remigi:remiquatre:v1';
export interface Result {
  board: Board;
  moves: number;
  seconds: number;
  minimum: 13;
  hints: 0;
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
function readPlay(p?: Play | null) {
  if (!p || !valid(p.id) || p.id >= COUNT || !valid(p.moves) || !valid(p.elapsedMs)) return null;
  const start = puzzle(p.id);
  if (!validBoard(p.board, start) || !Array.isArray(p.history) || p.history.length > 80 ||
      !p.history.every(b => validBoard(b, start) && b.includes(-1))) return null;
  if (p.moves < p.board.filter(t => t >= 0).length - 3) return null;
  return p;
}

export function loadStore(today: string): Store {
  let data: Partial<Store> = {};
  try { data = JSON.parse(localStorage.getItem(STORE_KEY) ?? '{}') ?? {}; } catch { /* Sense desat */ }
  const daily: Record<string, Result> = {};
  for (const [day, r] of Object.entries(data.daily ?? {})) {
    if (isDayKey(day) && r && valid(r.moves) && r.moves >= 13 && valid(r.seconds) && r.seconds > 0 &&
        validBoard(r.board, puzzle(dailyId(day))) && !r.board.includes(-1)) {
      daily[day] = { board: r.board, moves: r.moves, seconds: r.seconds, minimum: 13, hints: 0 };
    }
  }
  const play = readPlay(data.play);
  const random = readPlay(data.random);
  return {
    sound: data.sound !== false, sortByNumber: data.sortByNumber === true, daily,
    play: play && !daily[today] && play.id === dailyId(today) && play.board.includes(-1) ? play : null,
    random: random?.id === dailyId(today) ? null : random,
    randomWins: data.randomWins && valid(data.randomWins) ? data.randomWins : 0,
  };
}

export function saveStore(store: Store) {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(store)); } catch { /* Continua en memòria. */ }
}

export function record(store: Store, day: string, play: Play, practice: boolean): Store {
  const done = !play.board.includes(-1);
  if (practice) return { ...store, random: play, randomWins: store.randomWins + (done ? 1 : 0) };
  if (store.daily[day] || play.id !== dailyId(day)) return store;
  if (!done) return { ...store, play };
  const result: Result = {
    board: play.board, moves: play.moves, seconds: Math.max(1, Math.ceil(play.elapsedMs / 1000)), minimum: 13, hints: 0,
  };
  return { ...store, play: null, daily: { ...store.daily, [day]: result } };
}
