import { applyMove, createTileSet, type GameState, type Meld, type Move, type Tile } from '@remigi/core';

/**
 * Les partides gravades de la Remigi TV.
 *
 * Una partida de Remigi és reproduïble del tot a partir de l'estat inicial i
 * la llista de moviments: el motor (`applyMove`) és pur. Així doncs, gravar
 * una partida és desar aquestes dues coses, i tornar-la a veure és aplicar
 * els moviments un rere l'altre.
 *
 * Per no menjar-se el `localStorage` (que el Remigi comparteix amb El Tauler
 * a eltauler.cat), cada fitxa s'escriu amb dos caràcters: la seva posició al
 * joc complet de 106 fitxes, en base 36. Una partida sencera ocupa unes
 * poques kB.
 */

/** Una partida gravada, tal com es fa servir: estat inicial i moviments. */
export interface Recording {
  start: GameState;
  moves: Move[];
}

/* ---------- Fitxes ↔ codis de dos caràcters ---------- */

const TILES: readonly Tile[] = createTileSet();
const CODE_OF = new Map(TILES.map((tile, index) => [tile.id, index.toString(36).padStart(2, '0')]));
const TILE_OF = new Map(TILES.map((tile, index) => [index.toString(36).padStart(2, '0'), tile]));

function encodeTiles(tiles: readonly Tile[]): string {
  return tiles
    .map((tile) => {
      const code = CODE_OF.get(tile.id);
      if (!code) throw new Error(`fitxa desconeguda: ${tile.id}`);
      return code;
    })
    .join('');
}

function decodeTiles(text: string): Tile[] {
  if (text.length % 2 !== 0) throw new Error('codi de fitxes malmès');
  const tiles: Tile[] = [];
  for (let i = 0; i < text.length; i += 2) {
    const tile = TILE_OF.get(text.slice(i, i + 2));
    if (!tile) throw new Error('codi de fitxa desconegut');
    tiles.push({ ...tile });
  }
  return tiles;
}

/** Una taula: les jugades separades per punts. */
function encodeBoard(board: readonly Meld[]): string {
  return board.map(encodeTiles).join('.');
}

function decodeBoard(text: string): Meld[] {
  return text === '' ? [] : text.split('.').map(decodeTiles);
}

/** Un moviment: «d» per robar (o passar) i «p» + la taula sencera per jugar. */
export function encodeMove(move: Move): string {
  return move.type === 'draw' ? 'd' : `p${encodeBoard(move.board)}`;
}

export function decodeMove(text: string): Move {
  if (text === 'd') return { type: 'draw' };
  if (text.startsWith('p')) return { type: 'play', board: decodeBoard(text.slice(1)) };
  throw new Error('moviment malmès');
}

/* ---------- La partida sencera ---------- */

interface EncodedPlayer {
  i: string;
  n: string;
  k: 'human' | 'ai';
  l?: string;
  r: string;
  o: boolean;
}

/** La forma desada (JSON): curta, però llegible. */
export interface EncodedRecording {
  /** Versió del format. */
  v: 1;
  seed: number;
  bag: string;
  board: string;
  players: EncodedPlayer[];
  current: number;
  turn: number;
  passes: number;
  moves: string[];
}

export function encodeRecording(recording: Recording): EncodedRecording {
  const { start } = recording;
  return {
    v: 1,
    seed: start.seed,
    bag: encodeTiles(start.bag),
    board: encodeBoard(start.board),
    players: start.players.map((player) => ({
      i: player.id,
      n: player.name,
      k: player.kind,
      ...(player.aiLevel ? { l: player.aiLevel } : {}),
      r: encodeTiles(player.rack),
      o: player.hasOpened,
    })),
    current: start.currentPlayer,
    turn: start.turn,
    passes: start.consecutivePasses,
    moves: recording.moves.map(encodeMove),
  };
}

/**
 * Torna a muntar una partida gravada. El que hi ha desat no és de fiar, així
 * que tot es valida: si alguna cosa no quadra, `null` (val més perdre una
 * gravació que no pas penjar la pantalla).
 */
export function decodeRecording(value: unknown): Recording | null {
  try {
    const data = value as EncodedRecording;
    if (!data || data.v !== 1 || !Array.isArray(data.players) || !Array.isArray(data.moves)) return null;
    if (data.players.length < 2 || data.players.length > 4) return null;
    const start: GameState = {
      seed: Number(data.seed) || 0,
      bag: decodeTiles(String(data.bag)),
      board: decodeBoard(String(data.board)),
      players: data.players.map((player) => ({
        id: String(player.i),
        name: String(player.n),
        kind: player.k === 'human' ? 'human' : 'ai',
        ...(player.l ? { aiLevel: String(player.l) } : {}),
        rack: decodeTiles(String(player.r)),
        hasOpened: player.o === true,
      })),
      currentPlayer: Number(data.current),
      turn: Number(data.turn),
      consecutivePasses: Number(data.passes) || 0,
      status: 'playing',
    };
    if (!Number.isInteger(start.currentPlayer) || start.currentPlayer < 0 || start.currentPlayer >= start.players.length) {
      return null;
    }
    const moves = data.moves.map((move) => decodeMove(String(move)));
    return { start, moves };
  } catch {
    return null;
  }
}

/**
 * Tots els estats de la partida, del primer a l'últim. Si un moviment no és
 * legal (una gravació malmesa), la reproducció s'atura al darrer estat bo.
 */
export function replayStates(recording: Recording): GameState[] {
  const states = [recording.start];
  for (const move of recording.moves) {
    const current = states[states.length - 1];
    if (current.status !== 'playing') break;
    try {
      states.push(applyMove(current, move));
    } catch {
      break;
    }
  }
  return states;
}

/* ---------- Gravar mentre es juga ---------- */

/**
 * Quin moviment porta d'un estat al següent. El Remigi només en té dos:
 * jugar (la taula canvia) o robar/passar (la taula és la mateixa). Retorna
 * `null` si `next` no ve de `previous` amb un sol moviment (una partida nova,
 * per exemple): llavors s'ha de començar una gravació nova.
 */
export function moveBetween(previous: GameState, next: GameState): Move | null {
  if (previous.status !== 'playing' || previous.seed !== next.seed) return null;
  const sameTurn = next.status === 'finished' && next.turn === previous.turn;
  if (!sameTurn && next.turn !== previous.turn + 1) return null;
  const move: Move =
    encodeBoard(previous.board) === encodeBoard(next.board) ? { type: 'draw' } : { type: 'play', board: next.board };
  // Comprovació final: el moviment ha de portar exactament on som.
  try {
    const replayed = applyMove(previous, move);
    return sameState(replayed, next) ? move : null;
  } catch {
    return null;
  }
}

function sameState(a: GameState, b: GameState): boolean {
  return (
    a.currentPlayer === b.currentPlayer &&
    a.status === b.status &&
    a.bag.length === b.bag.length &&
    encodeBoard(a.board) === encodeBoard(b.board) &&
    a.players.every((player, i) => encodeTiles(player.rack) === encodeTiles(b.players[i]?.rack ?? []))
  );
}

/**
 * Afegeix un estat nou a una gravació en curs: si és el moviment següent,
 * s'hi apunta; si no (partida nova, estat que no lliga), en comença una de
 * nova a partir d'aquí.
 */
export function extendRecording(recording: Recording | null, last: GameState | null, next: GameState): Recording {
  if (recording && last && last !== next) {
    const move = moveBetween(last, next);
    if (move) return { start: recording.start, moves: [...recording.moves, move] };
  }
  if (recording && last === next) return recording;
  return { start: next, moves: [] };
}

/**
 * La gravació desada amb una partida a mitges, si de debò porta fins a
 * `game`. Si no lliga (una versió vella, dades tocades), es comença a gravar
 * des d'aquí.
 */
export function resumeRecording(saved: unknown, game: GameState): Recording {
  const recording = saved ? decodeRecording(saved) : null;
  if (recording) {
    const states = replayStates(recording);
    const last = states[states.length - 1];
    if (states.length === recording.moves.length + 1 && sameState(last, game)) return recording;
  }
  return { start: game, moves: [] };
}
