import { saveLocal } from '../storage/progress';
import { isDayKey } from '../dia/daily';
import { createDice, DICE_BOARDS, type Effort } from '../series/progress';
import { COUNT, dailyId, hint, levelId, puzzle, validBoard, type Board, type Play } from './game';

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
  /** Partides resoltes amb el dau, abans que hi hagués nivells. */
  randomWins: number;
  sound: boolean;
  sortByNumber: boolean;
}

const valid = (n: number) => Number.isSafeInteger(n) && n >= 0;
export type LevelPlay = Play & Effort;
export const shaped = (play: Partial<LevelPlay>) => Array.isArray(play.board);
interface Rules {
  key: string;
  game: 'remiquatre' | 'remiponts';
  /** Quants taulers hi ha, comptant els dels nivells. */
  count: number;
  dailyId(day: string): number;
  levelId(index: number): number;
  puzzle(id: number): Board;
  hint(board: Board, id: number): { index: number; tile: number; text: string };
  solved(board: Board, id: number): boolean;
}

export function makeStore({ key, game, count, dailyId, levelId, puzzle, hint, solved }: Rules) {
  const ponts = game === 'remiponts';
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
    return {
      sound: data.sound !== false, sortByNumber: data.sortByNumber === true, daily,
      play: play && !daily[today] && play.id === dailyId(today) && !solved(play.board, play.id) ? play : null,
      randomWins: data.randomWins && valid(data.randomWins) ? data.randomWins : 0,
    };
  }

  function saveStore(store: Store) {
    try { saveLocal(key, store); } catch { /* Continua en memòria. */ }
  }

  function record(store: Store, day: string, play: Play): Store {
    const done = solved(play.board, play.id);
    if (store.daily[day] || play.id !== dailyId(day)) return store;
    if (!done) return { ...store, play };
    const result: Result = {
      board: play.board, moves: play.moves, seconds: Math.max(1, Math.ceil(play.elapsedMs / 1000)),
      minimum: minimum(play.id), hints: play.hints ?? 0,
    };
    return { ...store, play: null, daily: { ...store.daily, [day]: result } };
  }
  /** La partida d’un nivell, o el tauler de sortida si no n’hi ha cap de vàlida. */
  function levelPlay(index: number, saved?: Play): Play {
    const play = readPlay(saved);
    const id = levelId(index);
    return play?.id === id && !solved(play.board, id) ? play : { id, board: puzzle(id), history: [], moves: 0, elapsedMs: 0 };
  }
  return { loadStore, saveStore, record, dailyId, puzzle, solved, hint, minimum, levelPlay };
}

export const fourStore = makeStore({
  key: STORE_KEY, game: 'remiquatre', count: COUNT + DICE_BOARDS, dailyId, levelId, puzzle,
  hint: (board, id) => hint(board, puzzle(id)), solved: board => !board.includes(-1),
});
export const { loadStore, saveStore, record } = fourStore;
export const fourDice = createDice<LevelPlay>('remiquatre', shaped);
