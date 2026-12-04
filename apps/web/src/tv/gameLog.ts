import {
  applyMove,
  createGame,
  type GameState,
  type Meld,
  type Move,
  type PlayerSetup,
  type Tile,
  type TileColor,
} from '@remigi/core';

/**
 * L'enregistrament d'una partida per a Remigi TV.
 *
 * Una partida de Remigi és reproduïble: `createGame` amb la mateixa llavor,
 * els mateixos jugadors i el mateix primer torn reparteix exactament les
 * mateixes fitxes, i robar sempre treu la primera del sac. Per tornar-la a
 * veure només cal saber, torn a torn, si el jugador va robar o com va deixar
 * la taula. Això és tot el que es desa, i en un format curt: cada fitxa és
 * una lletra de color, el número i la còpia («r7a» és el 7 vermell a; «ja»,
 * el joker a). Una partida sencera ocupa uns pocs kB.
 */

export type LogMode = 'lliure' | 'repte' | 'lliga' | 'dia' | 'tv';

export interface GameLog {
  v: 1;
  /** Data ISO de l'inici. */
  date: string;
  mode: LogMode;
  seed: number;
  /** Qui va fer el primer torn. */
  first: number;
  players: PlayerSetup[];
  /** Un moviment per torn: «d» (robar o passar) o la taula sencera codificada. */
  moves: string[];
}

const COLOR_CODE: Record<TileColor, string> = { red: 'r', blue: 'b', black: 'k', orange: 'o' };
const CODE_COLOR: Record<string, TileColor> = { r: 'red', b: 'blue', k: 'black', o: 'orange' };

export function encodeTile(tile: Tile): string {
  const copy = tile.id.slice(tile.id.lastIndexOf('-') + 1);
  return tile.kind === 'joker' ? `j${copy}` : `${COLOR_CODE[tile.color]}${tile.value}${copy}`;
}

export function decodeTile(code: string): Tile {
  const joker = /^j([a-z])$/.exec(code);
  if (joker) return { id: `joker-${joker[1]}`, kind: 'joker' };
  const number = /^([rbko])(\d{1,2})([a-z])$/.exec(code);
  if (!number) throw new Error(`fitxa desconeguda: ${code}`);
  const color = CODE_COLOR[number[1]];
  const value = Number(number[2]);
  return { id: `${color}-${value}-${number[3]}`, kind: 'number', color, value };
}

/** La taula sencera: jugades separades per «|» i fitxes per «,». */
export function encodeBoard(board: readonly Meld[]): string {
  return board.map((meld) => meld.map(encodeTile).join(',')).join('|');
}

export function decodeBoard(text: string): Meld[] {
  if (text === '') return [];
  return text.split('|').map((meld) => meld.split(',').map(decodeTile));
}

export const DRAW = 'd';

export function encodeMove(move: Move): string {
  return move.type === 'draw' ? DRAW : `p${encodeBoard(move.board)}`;
}

export function decodeMove(code: string): Move {
  if (code === DRAW) return { type: 'draw' };
  if (!code.startsWith('p')) throw new Error(`moviment desconegut: ${code}`);
  return { type: 'play', board: decodeBoard(code.slice(1)) };
}

/** Empremta d'un estat: prou per saber si dos estats són el mateix moment. */
export function stateSignature(state: GameState): string {
  return [
    state.turn,
    state.currentPlayer,
    state.status,
    state.bag.length,
    encodeBoard(state.board),
    ...state.players.map(
      (player) => `${player.hasOpened ? 1 : 0}:${player.rack.map(encodeTile).sort().join(',')}`,
    ),
  ].join('/');
}

/** La partida tal com va començar, refeta a partir de l'enregistrament. */
export function initialState(log: Pick<GameLog, 'seed' | 'first' | 'players'>): GameState {
  return createGame({ seed: log.seed, firstPlayer: log.first, players: log.players });
}

/**
 * Comença a enregistrar una partida que acaba de començar. Retorna `null` si
 * no és el primer torn o si la llavor no reparteix les mateixes fitxes (no
 * es podria reproduir).
 */
export function startLog(state: GameState, mode: LogMode, date = new Date().toISOString()): GameLog | null {
  if (state.turn !== 1 || state.board.length > 0 || state.status !== 'playing') return null;
  const log: GameLog = {
    v: 1,
    date,
    mode,
    seed: state.seed,
    first: state.currentPlayer,
    players: state.players.map((player) => ({
      name: player.name,
      kind: player.kind,
      ...(player.aiLevel ? { aiLevel: player.aiLevel } : {}),
    })),
    moves: [],
  };
  try {
    return stateSignature(initialState(log)) === stateSignature(state) ? log : null;
  } catch {
    return null;
  }
}

/**
 * Quin moviment porta de `before` a `after`, o `null` si no n'hi ha cap de
 * sol (s'ha començat una partida nova, s'ha saltat un torn…). Si la taula no
 * canvia, s'ha robat (o passat); si canvia, s'ha jugat i la taula nova és la
 * jugada. Es comprova aplicant-lo: el motor ha d'arribar exactament a `after`.
 */
export function inferMove(before: GameState, after: GameState): Move | null {
  if (before.status !== 'playing') return null;
  const move: Move =
    encodeBoard(before.board) === encodeBoard(after.board)
      ? { type: 'draw' }
      : { type: 'play', board: after.board };
  try {
    return stateSignature(applyMove(before, move)) === stateSignature(after) ? move : null;
  } catch {
    return null;
  }
}

export function appendMove(log: GameLog, move: Move): GameLog {
  return { ...log, moves: [...log.moves, encodeMove(move)] };
}

/** Tots els estats de la partida, del repartiment al final (un més que moviments). */
export function replayLog(log: GameLog): GameState[] {
  const states = [initialState(log)];
  for (const code of log.moves) {
    states.push(applyMove(states[states.length - 1], decodeMove(code)));
  }
  return states;
}

/** L'enregistrament té forma d'enregistrament i es pot reproduir de cap a peus. */
export function validLog(value: unknown): value is GameLog {
  if (typeof value !== 'object' || value === null) return false;
  const log = value as Partial<GameLog>;
  if (
    log.v !== 1 ||
    typeof log.date !== 'string' ||
    typeof log.mode !== 'string' ||
    !Number.isInteger(log.seed) ||
    !Number.isInteger(log.first) ||
    !Array.isArray(log.players) ||
    !Array.isArray(log.moves) ||
    !log.players.every((p) => p && typeof p.name === 'string' && (p.kind === 'human' || p.kind === 'ai')) ||
    !log.moves.every((m) => typeof m === 'string')
  ) {
    return false;
  }
  try {
    replayLog(log as GameLog);
    return true;
  } catch {
    return false;
  }
}

/* ---------- On es desen ---------- */

export const TV_HISTORY_KEY = 'remigi:tv:historial';
export const TV_RECORDING_PREFIX = 'remigi:tv:enregistrant:';
/** Quantes partides acabades es guarden per tornar-les a veure. */
export const TV_HISTORY_LIMIT = 15;

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

function readJson(store: Store | null, key: string): unknown {
  try {
    const raw = store?.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeJson(store: Store | null, key: string, value: unknown): void {
  try {
    store?.setItem(key, JSON.stringify(value));
  } catch {
    // Sense lloc o sense emmagatzematge: la partida es juga igual, només que no es podrà tornar a veure.
  }
}

/** Les partides acabades, de la més nova a la més antiga. */
export function loadHistory(store: Store | null): GameLog[] {
  const value = readJson(store, TV_HISTORY_KEY);
  return Array.isArray(value) ? value.filter(validLog) : [];
}

export function addToHistory(store: Store | null, log: GameLog): GameLog[] {
  const previous = loadHistory(store).filter((item) => !(item.seed === log.seed && item.date === log.date));
  const next = [log, ...previous].slice(0, TV_HISTORY_LIMIT);
  writeJson(store, TV_HISTORY_KEY, next);
  return next;
}

export function loadRecording(store: Store | null, mode: LogMode): GameLog | null {
  const value = readJson(store, TV_RECORDING_PREFIX + mode);
  return validLog(value) ? value : null;
}

export function saveRecording(store: Store | null, mode: LogMode, log: GameLog | null): void {
  if (log) writeJson(store, TV_RECORDING_PREFIX + mode, log);
  else {
    try {
      store?.removeItem(TV_RECORDING_PREFIX + mode);
    } catch {
      // res
    }
  }
}

/**
 * L'enregistrament que correspon a la partida que es reprèn: el desat, si en
 * reproduir-lo s'arriba exactament a aquesta partida; si no, un de nou si la
 * partida acaba de començar; i si tampoc, cap (aquesta no es podrà tornar a veure).
 */
export function recordingFor(saved: GameLog | null, game: GameState, mode: LogMode): GameLog | null {
  if (saved) {
    try {
      const states = replayLog(saved);
      if (stateSignature(states[states.length - 1]) === stateSignature(game)) return saved;
    } catch {
      // Malmès: es descarta.
    }
  }
  return startLog(game, mode);
}

/**
 * Un pas de l'enregistrador: la partida ha canviat de `before` a `after`.
 * Si és un moviment, s'afegeix; si és una partida nova, en comença un altre;
 * si no s'hi entén res, es deixa d'enregistrar.
 */
export function recordStep(log: GameLog | null, before: GameState, after: GameState, mode: LogMode): GameLog | null {
  if (before === after) return log;
  if (log) {
    const move = inferMove(before, after);
    if (move) return appendMove(log, move);
  }
  return startLog(after, mode);
}
