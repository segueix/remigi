import {
  DIFFICULTY_ORDER,
  applyMove,
  createEngine,
  createGame,
  type DifficultyKey,
  type GameState,
  type Move,
  type PlayCandidate,
  type RemigiEngine,
} from '@remigi/core';
import { pickPersonas } from '../game/bots';
import { EMPTY_MEMORY, commentTurn, type CommentMemory, type TurnComment } from './commentary';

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
): { step: BroadcastStep; memory: CommentMemory } {
  const after = applyMove(before, move);
  const best = bestFor(before, engine);
  const result = commentTurn({ before, after, move, index, best }, memory);
  return { step: { before, after, move, comment: result.comment }, memory: result.memory };
}

/**
 * Quant es queda a la vista cada torn: el faristol de qui juga es mostra
 * prou estona perquè l'espectador busqui què hi pot fer abans de veure-ho.
 * Com a mínim 10 s; com més fitxes, més estona (14 fitxes, uns 13 s), fins a
 * 18 s. Si les veus tarden més, s'esperen les veus.
 */
export function turnHoldMs(rackSize: number): number {
  return Math.max(10_000, Math.min(18_000, 8_000 + rackSize * 350));
}

