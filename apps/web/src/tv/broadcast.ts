import {
  DIFFICULTY_ORDER,
  applyMove,
  createEngine,
  createGame,
  type DifficultyKey,
  type GameState,
  type Meld,
  type Move,
  type PlayCandidate,
  type RemigiEngine,
} from '@remigi/core';
import { pickPersonas } from '../game/bots';
import { EMPTY_MEMORY, commentTurn, type CommentContext, type CommentMemory, type TurnComment } from './commentary';

/**
 * La retransmissió: la partida que es veu (gravada o en directe), els seus
 * estats i els comentaris de cada moviment. Sense React: la pantalla
 * (`TvScreen`) només hi demana el moviment següent.
 */

/** Sostre de la cerca del motor per comentar: prou per veure-hi, sense penjar la pantalla. */
export const ANALYSIS_MAX_NODES = 20000;

/** Motor només per analitzar: l'anàlisi és determinista. */
const analyst = createEngine();

/** La millor jugada de qui té el torn, segons el motor sense límits. */
export function bestFor(state: GameState, engine: RemigiEngine = analyst): PlayCandidate | null {
  if (state.status !== 'playing') return null;
  return engine.analyze(state, { playerIndex: state.currentPlayer, maxNodes: ANALYSIS_MAX_NODES }).bestPlay;
}

/** Noms dels nivells, per a la pantalla. */
export const LEVEL_NAMES: Record<DifficultyKey, string> = {
  rookie: 'novell',
  easy: 'fàcil',
  medium: 'mitjà',
  advanced: 'avançat',
  expert: 'expert',
};

/**
 * Una partida en directe: entre 2 i 4 bots amb nom i nivell a l'atzar
 * (sempre de nivells diferents, que així hi ha errors per comentar).
 */
export function newLiveGame(players: number, random: () => number = Math.random): GameState {
  const count = Math.max(2, Math.min(4, Math.round(players)));
  const personas = pickPersonas(count, random);
  const levels = [...DIFFICULTY_ORDER];
  const chosen: DifficultyKey[] = [];
  while (chosen.length < count) chosen.push(levels.splice(Math.floor(random() * levels.length), 1)[0]);
  return createGame({
    seed: Math.floor(random() * 2 ** 31),
    firstPlayer: Math.floor(random() * count),
    players: personas.map((persona, i) => ({ name: persona.name, kind: 'ai' as const, aiLevel: chosen[i] })),
  });
}

/** El moviment que fa el bot que té el torn (amb els errors humans del seu nivell). */
export function liveMove(state: GameState, engine: RemigiEngine): Move {
  return engine.play(state, { playerIndex: state.currentPlayer }).move;
}

export interface BroadcastStep {
  before: GameState;
  after: GameState;
  move: Move;
  comment: TurnComment;
}

/**
 * Avança un moviment i el comenta. La memòria del comentarista es passa d'un
 * pas al següent (i es pot desar per tornar enrere).
 */
export function step(
  before: GameState,
  move: Move,
  index: number,
  memory: CommentMemory = EMPTY_MEMORY,
  engine: RemigiEngine = analyst,
  context: CommentContext = {},
  /** Sense anàlisi (els torns que el resum salta): ràpid, però sense errades ni jugada millor. */
  analyse = true,
): { step: BroadcastStep; memory: CommentMemory } {
  const after = applyMove(before, move);
  const best = analyse ? bestFor(before, engine) : null;
  const result = commentTurn({ before, after, move, index, best, context }, memory);
  return { step: { before, after, move, comment: result.comment }, memory: result.memory };
}

/* ---------- Com es veu cada torn ---------- */

/**
 * Les durades de cada fase d'un torn, en mil·lisegons. Sense jugada possible
 * va ràpid però s'entén: el faristol s'ordena per números, després per colors,
 * i canvia el torn. Amb jugada va lent: primer es marquen les fitxes que
 * baixaran, després la taula canvia jugada a jugada, i la taula final es
 * queda a la vista.
 */
export interface TurnTiming {
  sortNumbers: number;
  sortColors: number;
  prepare: number;
  reveal: number;
  holdPlay: number;
}

export function turnTiming(kind: 'sense-jugada' | 'oblidada' | 'jugada'): TurnTiming {
  if (kind === 'sense-jugada') return { sortNumbers: 900, sortColors: 900, prepare: 0, reveal: 0, holdPlay: 0 };
  // Robar havent-hi jugada: una mica més a poc a poc, perquè es vegi què hi havia.
  if (kind === 'oblidada') return { sortNumbers: 1500, sortColors: 1500, prepare: 0, reveal: 0, holdPlay: 0 };
  return { sortNumbers: 0, sortColors: 0, prepare: 2200, reveal: 1400, holdPlay: 3500 };
}

const meldKeyOf = (meld: Meld) =>
  meld
    .map((tile) => tile.id)
    .sort()
    .join('|');

/**
 * Les taules intermèdies d'una jugada, perquè es vegi pas a pas: primer les
 * jugades que no canvien i, una a una, les noves o refetes. Mentre una jugada
 * nova encara no hi és, les fitxes de la taula que se'n duu es queden on eren
 * (les restes de les jugades desfetes, al final), com quan es remena una taula
 * de debò. L'última taula és sempre la definitiva.
 */
export function revealSteps(before: readonly Meld[], after: readonly Meld[]): Meld[][] {
  const beforeKeys = new Set(before.map(meldKeyOf));
  const changed = after.map((meld) => !beforeKeys.has(meldKeyOf(meld)));
  const changedIndexes = changed.flatMap((isChanged, index) => (isChanged ? [index] : []));
  const afterKeys = new Set(after.map(meldKeyOf));
  const broken = before.filter((meld) => !afterKeys.has(meldKeyOf(meld)));
  const steps: Meld[][] = [];
  for (let shown = 1; shown <= changedIndexes.length; shown++) {
    const revealed = new Set(changedIndexes.slice(0, shown));
    const board = after.filter((_, index) => !changed[index] || revealed.has(index));
    const used = new Set(board.flat().map((tile) => tile.id));
    const remnants = broken
      .map((meld) => meld.filter((tile) => !used.has(tile.id)))
      .filter((meld) => meld.length > 0);
    steps.push([...board, ...remnants]);
  }
  if (steps.length === 0) steps.push([...after]);
  return steps;
}
