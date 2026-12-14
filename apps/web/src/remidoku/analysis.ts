import type { GameSpec } from './modes';
import type { DailyResult, RemidokuStore, SavedPlay } from './desat';
import { scoreFor } from './ranking';
import type { Puzzle } from './remidoku';

export interface Action {
  ms: number;
  kind: 'move' | 'drag' | 'invalid' | 'undo' | 'restart' | 'hint' | 'assist' | 'note';
  id?: number;
  to?: number;
}

export interface Session {
  spec: GameSpec;
  mode: 'daily' | 'archive' | 'practice';
  started: string;
  board: Pick<Puzzle, 'size' | 'open' | 'start' | 'pool' | 'clues'>;
  actions: Action[];
  progress: Pick<SavedPlay, 'moves' | 'hints' | 'placed' | 'elapsedMs'>;
  result?: DailyResult & { score?: number };
}

const key = 'remigi:remidoku:analysis:1';
export function readSessions(): Session[] {
  try {
    const records = JSON.parse(localStorage.getItem(key) ?? '[]');
    return Array.isArray(records) ? records.filter(s => s?.spec && Array.isArray(s.actions)) : [];
  } catch { return []; }
}

/** Només es desa la traça en sortir o al final, fora del camí de cada toc. */
export function saveSession(session: Session) {
  try {
    const other = readSessions().filter(s => s.spec.seed !== session.spec.seed || s.spec.day !== session.spec.day);
    localStorage.setItem(key, JSON.stringify([session, ...other].slice(0, 100)));
  } catch { /* La partida continua si s’ha esgotat la quota. */ }
}

export function exportHistory(store: RemidokuStore, today: string) {
  const results = (values: Record<string, DailyResult>) =>
    Object.entries(values).map(([day, r]) => ({ day, ...r, score: scoreFor(r) }));
  const data = {
    version: 1, exported: new Date().toISOString(),
    scoring: 'floor(100000 * minimum / (10 * moves + seconds))',
    daily: results(store.daily), archive: results(store.archive), sessions: readSessions(),
  };
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `remidoku-historial-${today}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
