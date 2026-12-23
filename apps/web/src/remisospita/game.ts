import { saveLocal } from '../storage/progress';
import { caseKey } from './progress';
import { initialValues, solved, type Puzzle } from './puzzle';

export interface Position {
  values: number[];
  notes: number[];
  suspect: number | null;
}

interface Step {
  current: Position;
  base: Position | null;
}

export interface Game extends Step {
  history: Step[];
  hints: number;
  trials: number;
}

export function start(p: Puzzle): Game {
  const current = { values: initialValues(p), notes: Array(16).fill(0), suspect: null };
  return { current, history: [], base: null, hints: 0, trials: 0 };
}

type Action =
  | { type: 'write' | 'note'; cell: number; n: number }
  | { type: 'suspect'; sum: number }
  | { type: 'undo' | 'reset' | 'try' | 'discard' | 'keep' | 'hint' };

export function play(p: Puzzle, game: Game, action: Action): Game {
  const { current, base, history } = game;
  if (solved(p, current.values, current.suspect)) return game;
  const change = (next: Position): Game => ({
    ...game, current: next, history: [...history.slice(-99), { current, base }],
  });
  switch (action.type) {
    case 'hint': return { ...game, hints: game.hints + 1 };
    case 'try': return base ? game : { ...change(current), base: current, trials: game.trials + 1 };
    case 'discard': return base ? { ...change(base), base: null } : game;
    case 'keep': return { ...change(current), base: null };
    case 'reset': return { ...change(start(p).current), base: null };
    case 'undo': return history.length ? { ...game, ...history[history.length - 1], history: history.slice(0, -1) } : game;
    case 'suspect': return change({ ...current, suspect: current.suspect === action.sum ? null : action.sum });
    case 'note':
    case 'write': {
      const { cell, n } = action;
      if (cell === p.given) return game;
      const values = current.values.slice();
      const notes = current.notes.slice();
      if (action.type === 'note') {
        if (values[cell]) return game;
        notes[cell] ^= 1 << (n - 1);
      } else {
        if (values[cell] === n && !notes[cell]) return game;
        values[cell] = n;
        notes[cell] = 0;
      }
      return change({ ...current, values, notes });
    }
  }
}


function valid(p: Puzzle, pos: Position) {
  const { values, notes, suspect } = pos;
  const list = (a: number[], max: number) => Array.isArray(a) && a.length === 16 &&
    a.every(n => Number.isInteger(n) && n >= 0 && n <= max);
  return list(values, 4) && values[p.given] === p.value && list(notes, 15) &&
    (suspect === null || (Number.isInteger(suspect) && !!p.sums[suspect]));
}

/** Recupera una partida desada només si encara és vàlida per a aquest cas. */
export function restore(p: Puzzle, g?: Game): Game {
  const step = (s: Step) => valid(p, s.current) && (s.base === null || valid(p, s.base));
  try {
    if (g && step(g) && Array.isArray(g.history) && g.history.length <= 100 && g.history.every(step) &&
        [g.hints, g.trials].every(n => Number.isSafeInteger(n) && n >= 0)) return g;
  } catch { /* Dades malmeses. */ }
  return start(p);
}

export function load(day: string, p: Puzzle): Game {
  try {
    const data = JSON.parse(localStorage.getItem(caseKey) ?? 'null');
    if (data?.day === day) return restore(p, data.game);
  } catch { /* Emmagatzematge bloquejat o dades malmeses. */ }
  return start(p);
}

export function save(day: string, game: Game) {
  try {
    saveLocal(caseKey, { day, game });
  } catch { /* La partida continua en memòria. */ }
}
