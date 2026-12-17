import { isValidMeld, type Meld, type NumberTile } from '@remigi/core';
import { ALL_TILES, TILE_TOTAL, codeOfIndex, meldOfIndexes, splitCodes, tileOfId } from './fitxes';

/*
 * El catàleg del RemiGlífic: la llista de partides (una per dia) i com es
 * reconstrueixen els vuit estats de referència de cadascuna.
 *
 * Format (vegeu docs/REMIGLIFIC.md):
 *
 *   { "version": 1, "games": [ { "id", "board", "player", "botA", "botB", "steps" }, … ] }
 *
 * - `board`: la taula inicial, combinacions separades per espais.
 * - `player`: el faristol inicial del jugador (sis fitxes, en l'ordre en què es veuen).
 * - `botA`, `botB`: les tres fitxes de cada robot; la primera la juga a la
 *   primera ronda, la segona a la segona, i la tercera li queda al final.
 * - `steps`: set cadenes (jugador, A, B, jugador, A, B, jugador). Cada una diu
 *   només les combinacions noves o modificades d'aquella intervenció.
 *
 * Reconstrucció d'un pas: les combinacions anteriors que no comparteixen cap
 * fitxa amb les del pas es queden; les que en comparteixen alguna se
 * substitueixen per les noves. Totes les fitxes retirades han de tornar a
 * sortir, cap no es pot repetir i la diferència ha de ser exactament
 * l'aportació del torn (dues fitxes del faristol del jugador, o la fitxa que
 * toca del robot). Qualsevol altra cosa és un catàleg corrupte, i l'error diu
 * el registre i el pas.
 *
 * Pur: sense navegador ni cerca combinatòria (el cercador exacte és a
 * `solver.ts` i només el fan servir el validador i les proves).
 */

export interface CatalogRecord {
  id: number;
  board: string;
  player: string;
  botA: string;
  botB: string;
  steps: string[];
}

export interface CatalogFile {
  version: number;
  games: CatalogRecord[];
}

/** El format breu només necessita el tauler, el faristol i el final. */
export interface SingleRecord {
  id: number;
  board: string;
  player: string;
  solution: string;
}

export const SINGLE_VERSION = 2;

export interface SingleCatalog {
  version: typeof SINGLE_VERSION;
  games: SingleRecord[];
}

export type Actor = 'jugador' | 'A' | 'B';

/** Qui intervé a cada pas. */
export const STEP_ACTORS: readonly Actor[] = ['jugador', 'A', 'B', 'jugador', 'A', 'B', 'jugador'];
/** Els passos humans (índexs de `steps`): les tres jugades del jugador. */
export const HUMAN_STEPS: readonly number[] = [0, 3, 6];
export const STEP_COUNT = 7;
/** Fitxes a la taula, al faristol del jugador i als dels robots, a l'inici i al final. */
export const START_COUNTS = { board: 20, player: 6, botA: 3, botB: 3 } as const;
export const END_COUNTS = { board: 30, player: 0, botA: 1, botB: 1 } as const;
export const INITIAL_MELDS = 6;

export interface RefState {
  board: Meld[];
  player: NumberTile[];
  botA: NumberTile[];
  botB: NumberTile[];
}

export interface RefStep {
  actor: Actor;
  /** Les fitxes que entren a la taula en aquest pas. */
  added: NumberTile[];
  /** Les combinacions noves o modificades (com al catàleg). */
  changed: NumberTile[][];
}

export interface ReferenceGame {
  id: number;
  /** Els estats: l'inicial i el de després de cada pas. */
  states: RefState[];
  steps: RefStep[];
}

/** Un catàleg que no es pot fer servir, amb el registre i el pas (1–7) on falla. */
export class CatalogError extends Error {
  constructor(
    readonly gameId: number | null,
    readonly step: number | null,
    readonly detail: string,
  ) {
    super(
      [gameId !== null ? `Registre ${gameId}` : 'Catàleg', step !== null ? `pas ${step}` : null]
        .filter(Boolean)
        .join(', ') + `: ${detail}`,
    );
    this.name = 'CatalogError';
  }
}

/** Llegeix una taula del catàleg («G1G2G3 V5V6V7»). */
export function parseBoard(text: string, fail: (detail: string) => never): NumberTile[][] {
  if (typeof text !== 'string' || text.trim() === '') fail('taula buida');
  return text.trim().split(/\s+/).map((part) => {
    const indexes = splitCodes(part);
    if (!indexes) fail(`la combinació «${part}» no es pot llegir`);
    const meld = meldOfIndexes(indexes);
    if (!isValidMeld(meld)) fail(`«${part}» no és una combinació legal`);
    return meld;
  });
}

function parseTiles(text: unknown, what: string, size: number, fail: (detail: string) => never): NumberTile[] {
  if (typeof text !== 'string') fail(`falta ${what}`);
  const indexes = splitCodes(text);
  if (!indexes) fail(`${what} («${text}») no es pot llegir`);
  if (indexes.length !== size) fail(`${what} ha de tenir ${size} fitxes i en té ${indexes.length}`);
  if (new Set(indexes).size !== indexes.length) fail(`${what} té fitxes repetides`);
  return indexes.map((i) => ALL_TILES[i]);
}

const ids = (tiles: readonly { id: string }[]) => tiles.map((t) => t.id);

/**
 * Reconstrueix els vuit estats d'un registre i el comprova pas a pas. Llança
 * `CatalogError` amb el registre i el pas si alguna cosa no quadra.
 */
export function reconstruct(record: CatalogRecord): ReferenceGame {
  const id = typeof record?.id === 'number' ? record.id : null;
  let stepNo: number | null = null;
  const fail = (detail: string): never => {
    throw new CatalogError(id, stepNo, detail);
  };
  if (id === null || !Number.isInteger(id) || id < 1) fail('id no vàlid');

  const board = parseBoard(record.board, fail);
  if (board.length !== INITIAL_MELDS) fail(`la taula inicial ha de tenir ${INITIAL_MELDS} combinacions i en té ${board.length}`);
  const player = parseTiles(record.player, 'el faristol del jugador', START_COUNTS.player, fail);
  const botA = parseTiles(record.botA, 'el faristol del robot A', START_COUNTS.botA, fail);
  const botB = parseTiles(record.botB, 'el faristol del robot B', START_COUNTS.botB, fail);

  const all = [...board.flat(), ...player, ...botA, ...botB].map((t) => t.id);
  if (board.flat().length !== START_COUNTS.board) fail(`la taula inicial ha de tenir ${START_COUNTS.board} fitxes i en té ${board.flat().length}`);
  if (new Set(all).size !== all.length) fail('hi ha fitxes repetides entre la taula i els faristols');
  if (all.length !== TILE_TOTAL) fail(`el repartiment ha de fer servir les ${TILE_TOTAL} fitxes i en fa servir ${all.length}`);

  if (!Array.isArray(record.steps) || record.steps.length !== STEP_COUNT) {
    fail(`calen ${STEP_COUNT} passos i n'hi ha ${Array.isArray(record.steps) ? record.steps.length : 0}`);
  }

  const states: RefState[] = [{ board, player, botA, botB }];
  const steps: RefStep[] = [];
  let robotRound = [0, 0];

  for (let k = 0; k < STEP_COUNT; k++) {
    stepNo = k + 1;
    const prev = states[k];
    const actor = STEP_ACTORS[k];
    const changed = parseBoard(record.steps[k], fail);
    const changedIds = ids(changed.flat());
    if (new Set(changedIds).size !== changedIds.length) fail('una fitxa surt dues vegades a les combinacions del pas');
    const touched = new Set(changedIds);
    const removed = prev.board.filter((meld) => meld.some((t) => touched.has(t.id)));
    const kept = prev.board.filter((meld) => !meld.some((t) => touched.has(t.id)));
    const removedIds = ids(removed.flat());
    const lost = removedIds.filter((tid) => !touched.has(tid));
    if (lost.length > 0) fail(`les fitxes ${lost.map((tid) => code(tileOfId(tid)!)).join(', ')} desapareixen de la taula`);
    const onBoard = new Set(ids(prev.board.flat()));
    const added = changed.flat().filter((t) => !onBoard.has(t.id));

    let player = prev.player;
    let botA = prev.botA;
    let botB = prev.botB;
    if (actor === 'jugador') {
      if (added.length !== 2) fail(`el jugador ha d'aportar dues fitxes i n'aporta ${added.length}`);
      const own = new Set(ids(prev.player));
      const foreign = added.filter((t) => !own.has(t.id));
      if (foreign.length > 0) fail(`el jugador aporta ${foreign.map(code).join(', ')}, que no és al seu faristol`);
      const played = new Set(ids(added));
      player = prev.player.filter((t) => !played.has(t.id));
    } else {
      const seat = actor === 'A' ? 0 : 1;
      const rack = actor === 'A' ? prev.botA : prev.botB;
      const original = actor === 'A' ? states[0].botA : states[0].botB;
      const expected = original[robotRound[seat]];
      if (added.length !== 1) fail(`el robot ${actor} ha d'aportar una fitxa i n'aporta ${added.length}`);
      if (added[0].id !== expected.id) fail(`el robot ${actor} havia de jugar ${code(expected)} i juga ${code(added[0])}`);
      const rest = rack.filter((t) => t.id !== expected.id);
      if (actor === 'A') botA = rest;
      else botB = rest;
      robotRound = seat === 0 ? [robotRound[0] + 1, robotRound[1]] : [robotRound[0], robotRound[1] + 1];
    }

    // Les combinacions noves van on era la primera que es retira; la resta es queda al seu lloc.
    const firstRemoved = prev.board.findIndex((meld) => meld.some((t) => touched.has(t.id)));
    // Totes les d'abans de la primera retirada es queden: la posició és la mateixa.
    const at = firstRemoved < 0 ? kept.length : firstRemoved;
    const nextBoard = [...kept.slice(0, at), ...changed, ...kept.slice(at)];
    steps.push({ actor, added, changed });
    states.push({ board: nextBoard, player, botA, botB });
  }

  stepNo = null;
  const last = states[STEP_COUNT];
  const counts = {
    board: last.board.flat().length,
    player: last.player.length,
    botA: last.botA.length,
    botB: last.botB.length,
  };
  if (counts.board !== END_COUNTS.board || counts.player !== 0 || counts.botA !== 1 || counts.botB !== 1) {
    fail(`el final ha de ser 30, 0, 1, 1 i és ${counts.board}, ${counts.player}, ${counts.botA}, ${counts.botB}`);
  }
  if (last.botA[0].id === last.botB[0].id) fail('els dos robots acaben amb la mateixa fitxa');
  return { id: id as number, states, steps };
}

function code(tile: NumberTile): string {
  return codeOfIndex(ALL_TILES.findIndex((t) => t.id === tile.id));
}

/** Validació estructural del repte diari. La cerca exacta es fa fora del mòbil. */
export function reconstructSingle(record: SingleRecord): ReferenceGame {
  const fail = (why: string): never => { throw new CatalogError(record.id, null, why); };
  const board = parseBoard(record.board, fail);
  const player = parseTiles(record.player, 'el faristol', 4, fail);
  const end = parseBoard(record.solution, fail);
  const initial = ids(board.flat());
  const final = new Set(ids(end.flat()));
  if (board.length !== 4 || initial.length < 12 || initial.length > 16) fail('calen quatre combinacions i de 12 a 16 fitxes');
  const all = [...initial, ...ids(player)];
  if (new Set(all).size !== all.length || final.size !== end.flat().length) fail('fitxes repetides');
  const added = player.filter((tile) => final.has(tile.id));
  if (added.length !== 2 || final.size !== initial.length + 2 || initial.some((id) => !final.has(id))) {
    fail('el final ha de conservar la taula i afegir exactament dues fitxes del faristol');
  }
  const changed = end.filter((meld) => !board.some((old) =>
    old.length === meld.length && old.every((tile) => meld.includes(tile))));
  return {
    id: record.id,
    states: [
      { board, player, botA: [], botB: [] },
      { board: end, player: player.filter((tile) => !final.has(tile.id)), botA: [], botB: [] },
    ],
    steps: [{ actor: 'jugador', changed, added }],
  };
}

/** Llegeix un sol registre del catàleg que correspon al dia. */
export function readRecord(file: CatalogFile | SingleCatalog, id: number): ReferenceGame {
  const record = file.games?.[id - 1];
  if (!record || record.id !== id) throw new CatalogError(record?.id ?? null, null, `s'esperava l'id ${id} a la posició ${id}`);
  if (file.version === SINGLE_VERSION && 'solution' in record) return reconstructSingle(record);
  if (file.version === 1 && 'steps' in record) return reconstruct(record);
  throw new CatalogError(id, null, 'el format no correspon a la versió del catàleg');
}

/** Comprova també que els identificadors siguin correlatius. */
export function parseCatalog(raw: unknown): { version: number; games: ReferenceGame[] } {
  const file = raw as CatalogFile | SingleCatalog | null;
  if (!file || typeof file !== 'object') throw new CatalogError(null, null, 'el fitxer no és un objecte JSON');
  if (file.version !== 1 && file.version !== SINGLE_VERSION) throw new CatalogError(null, null, `versió desconeguda (${String(file.version)})`);
  if (!Array.isArray(file.games) || file.games.length === 0) throw new CatalogError(null, null, 'no hi ha cap partida');
  return { version: file.version, games: file.games.map((_, i) => readRecord(file, i + 1)) };
}

/** Les fitxes que juga cada actor al llarg de la partida, en ordre. */
export function contributions(game: ReferenceGame, actor: Actor): NumberTile[][] {
  return game.steps.filter((s) => s.actor === actor).map((s) => s.added);
}
