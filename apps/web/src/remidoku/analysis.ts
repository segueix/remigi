import type { GameSpec } from './modes';
import type { DailyResult, RemidokuStore, SavedPlay } from './desat';
import { LEVEL_NAMES, scoreFor } from './diari';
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
const MAX_SESSIONS = 100;
/** Una represa conserva una sola traça. El dau és independent del repte del mateix dia. */
function withLatest(sessions: Session[], latest: Session): Session[] {
  return [latest, ...sessions.filter(s => s.spec.day !== latest.spec.day || s.spec.seed !== latest.spec.seed
    || (s.mode === 'practice') !== (latest.mode === 'practice'))].slice(0, MAX_SESSIONS);
}

export function readSessions(): Session[] {
  try {
    const records = JSON.parse(localStorage.getItem(key) ?? '[]');
    return Array.isArray(records) ? records.filter(s => s?.spec && Array.isArray(s.actions)) : [];
  } catch { return []; }
}

/** Només es desa la traça en sortir o al final, fora del camí de cada toc. */
export function saveSession(session: Session) {
  try {
    localStorage.setItem(key, JSON.stringify(withLatest(readSessions(), session)));
  } catch { /* La partida continua si s’ha esgotat la quota. */ }
}

export type HistoryFormat = 'csv' | 'json';

type Summary = {
  day: string;
  mode: Session['mode'];
  result?: DailyResult;
  progress?: Pick<SavedPlay, 'moves' | 'hints' | 'elapsedMs'> & { seed?: number };
  session?: Session;
};

/** Conserva el JSON original. Els resums també cobreixen els reptes que ja no tenen traça. */
export function historyData(store: RemidokuStore, today: string, saved: Session[], current: Session | null = null) {
  const sessions = current ? withLatest(saved, current) : saved;
  const results = (values: Record<string, DailyResult>) =>
    Object.entries(values).map(([day, r]) => ({ day, ...r, score: scoreFor(r) }));
  const inProgress = Object.values(store.games)
    .filter(g => !store.daily[g.day] && !store.archive[g.day] &&
      !sessions.some(s => s.mode !== 'practice' && s.spec.day === g.day && s.spec.seed === g.seed))
    .map(({ day, seed, moves, hints, elapsedMs }) => ({
      day, seed, moves, hints, elapsedMs, mode: day === today ? 'daily' as const : 'archive' as const,
    }));
  return {
    version: 1, exported: new Date().toISOString(),
    scoring: 'floor(100000 * minimum / (10 * moves + seconds))',
    daily: results(store.daily), archive: results(store.archive), inProgress, sessions,
  };
}

const modes = { daily: 'Repte del dia', archive: 'Repte anterior', practice: 'Dau' };

/** Una fila per repte o tirada del dau. Els camps que no es van registrar queden buits. */
export function historyCsv(data: ReturnType<typeof historyData>): string {
  const games = new Map<string, Summary>();
  for (const mode of ['daily', 'archive'] as const) {
    for (const r of data[mode]) games.set(r.day, { day: r.day, mode, result: r });
  }
  for (const g of data.inProgress) games.set(g.day, { day: g.day, mode: g.mode, progress: g });
  for (const s of data.sessions) {
    const { day, seed } = s.spec;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !Number.isSafeInteger(seed) || !s.board || !s.progress) continue;
    const id = s.mode === 'practice' ? day + '/' + seed : day;
    const known = games.get(id);
    if (known?.session) continue;
    games.set(id, { day, mode: known?.mode ?? s.mode, result: known?.result ?? s.result, progress: s.progress, session: s });
  }
  const lines = [
    'Data;Modalitat;Estat;Nivell;Tauler;Números fixos;Moviments;Mínim;Moviments de més;Pistes;Temps (s);Punts;Desfets;Reinicis;Intents no vàlids;Ajudes aplicades;Llavor',
  ];
  // Només camps numèrics i etiquetes pròpies del joc, sense dades del perfil.
  const number = (v?: number) => v !== undefined && Number.isSafeInteger(v) && v >= 0 ? v : undefined;
  for (const { day, mode, result, progress, session: s } of [...games.values()].sort((a, b) => b.day.localeCompare(a.day))) {
    const count = (kind: Action['kind']) => s?.actions.filter(a => a.kind === kind).length;
    const minimum = result?.minimum ?? s?.board.pool?.length;
    const moves = number(result?.moves ?? progress?.moves);
    const seconds = result?.seconds ?? (progress?.elapsedMs === undefined ? undefined : Math.floor(progress.elapsedMs / 1000));
    const size = number(s?.board.size);
    lines.push([
      day, modes[mode], result ? 'Resolta' : 'Sense acabar',
      s && LEVEL_NAMES[s.spec.level], size && size + ' × ' + size,
      s?.board.clues && Object.keys(s.board.clues).length, moves, number(minimum),
      result && moves !== undefined && minimum !== undefined ? number(moves - minimum) : undefined,
      number(result?.hints ?? progress?.hints), number(seconds), result && number(scoreFor(result)),
      count('undo'), count('restart'), count('invalid'), count('assist'), number(s?.spec.seed ?? progress?.seed),
    ].join(';'));
  }
  // UTF-8 amb marca d'ordre de bytes i separador per a fulls de càlcul en català.
  return '\uFEFF' + lines.join('\r\n') + '\r\n';
}

export function exportHistory(store: RemidokuStore, today: string, format: HistoryFormat, current: Session | null) {
  const data = historyData(store, today, readSessions(), current);
  const csv = format === 'csv';
  const content = csv ? historyCsv(data) : JSON.stringify(data, null, 2);
  const type = csv ? 'text/csv;charset=utf-8' : 'application/json;charset=utf-8';
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `remidoku-historial-${today}.${format}`;
  document.body.appendChild(a);
  try {
    a.click();
  } finally {
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
}
