import { isValidMeld, type Meld, type NumberTile, type Tile } from '@remigi/core';
import { moveTile, playedTileIds, type Destination, type TurnDraft } from '../game/turnDraft';
import { HUMAN_STEPS, SINGLE_VERSION, STEP_ACTORS, STEP_COUNT, type Actor, type ReferenceGame, type RefState } from './cataleg';
import { ALL_TILES, indexesOf, maskOfMelds, tileOfId } from './fitxes';
import { transferPlan } from './trasllats';

/*
 * La partida del RemiGlífic, pura i serialitzable: el que es desa a cada
 * acció. A la versió 2 el pas 0 és el repte i l'1 ja és el resultat.
 * Es manté la seqüència original per reprendre els desats de la versió 1.
 *
 * `step` diu quantes intervencions s'han confirmat (0 a 7). Als passos 0, 3 i
 * 6 juga el jugador; a l'1 i el 4, el robot A; al 2 i el 5, el B; el 7 és el
 * final. Els robots no busquen res: porten la taula a l'estat de referència
 * del catàleg de després de la seva intervenció. Com que cada torn humà té una
 * sola parella vàlida, el jugador sempre acaba amb les mateixes fitxes que la
 * referència i només pot canviar com les ha repartides: el robot ho
 * reorganitza quan entra.
 *
 * Una jugada humana es valida per les regles i els identificadors: dues fitxes
 * del faristol, totes les combinacions legals i les mateixes fitxes que hi
 * havia (cap de perduda, cap de repetida). Qualsevol distribució val.
 */

/** Dues fitxes per jugada. */
export const PAIR = 2;
/** Dues pistes per torn. */
export const HINT_LEVELS = 2;
export const HUMAN_TURNS = 3; // Catàleg original
export const turnCount = (version: number) => version === SINGLE_VERSION ? 1 : HUMAN_TURNS;
/** Límits del que es desa (i del que es pot publicar). */
export const MAX_MOVES = 999;
export const MAX_SECONDS = 86_399;

export interface SavedDraft {
  board: string[][];
  rack: string[];
}

export interface Play {
  /** El dia original del repte (AAAA-MM-DD): el resultat s'hi imputa encara que s'acabi l'endemà. */
  day: string;
  /** La versió del catàleg i l'id de la partida. */
  version: number;
  id: number;
  /** Intervencions confirmades (0–7). */
  step: number;
  /** La taula confirmada (la del jugador en acabar el seu torn, o la de referència després dels robots). */
  board: string[][];
  player: string[];
  botA: string[];
  botB: string[];
  /**
   * El torn humà en curs: la història de l'esborrany. La primera és la posició
   * d'inici del torn; cada moviment efectiu n'afegeix una i «Desfés» en treu
   * l'última. Buida mentre juguen els robots o en acabar.
   */
  history: SavedDraft[];
  /** L'ordre del faristol que veu el jugador (vegeu `rackOrder.ts`). */
  rackOrder: string[];
  /** Nivell de pista consultat a cada torn humà (0, 1 o 2). */
  hints: number[];
  /** Moviments dels torns confirmats. */
  moves: number;
  /** Moviments de cada torn confirmat. */
  turnMoves: number[];
  /** Temps actiu acumulat (només amb la partida visible i el torn humà). */
  elapsedMs: number;
  /** El rellotge comença amb la primera interacció de joc. */
  started: boolean;
}

export type Phase = { kind: 'jugador'; turn: number } | { kind: 'robot'; seat: 'A' | 'B' } | { kind: 'final' };

export function phaseOf(play: Pick<Play, 'step' | 'version'>): Phase {
  if (play.version === SINGLE_VERSION) return play.step === 0 ? { kind: 'jugador', turn: 0 } : { kind: 'final' };
  if (play.step >= STEP_COUNT) return { kind: 'final' };
  const actor: Actor = STEP_ACTORS[play.step];
  if (actor === 'jugador') return { kind: 'jugador', turn: HUMAN_STEPS.indexOf(play.step) };
  return { kind: 'robot', seat: actor };
}

/** La jugada (1, 2 o 3) que es veu a la capçalera: la que toca o la que s'acaba de fer. */
export function turnNumber(play: Pick<Play, 'step'>): number {
  return Math.min(HUMAN_TURNS, Math.floor(play.step / 3) + 1);
}

const idsOf = (tiles: readonly Tile[]) => tiles.map((t) => t.id);
const boardIds = (board: readonly Meld[]) => board.map(idsOf);

export function newPlay(game: ReferenceGame, day: string, version: number): Play {
  const start = game.states[0];
  return {
    day,
    version,
    id: game.id,
    step: 0,
    board: boardIds(start.board),
    player: idsOf(start.player),
    botA: idsOf(start.botA),
    botB: idsOf(start.botB),
    history: [{ board: boardIds(start.board), rack: idsOf(start.player) }],
    rackOrder: idsOf(start.player),
    hints: Array(turnCount(version)).fill(0),
    moves: 0,
    turnMoves: [],
    elapsedMs: 0,
    started: false,
  };
}

function tilesOf(ids: readonly string[]): NumberTile[] {
  return ids.map((id) => {
    const tile = tileOfId(id);
    if (!tile) throw new Error(`Fitxa desconeguda: ${id}`);
    return tile;
  });
}

export function boardOf(ids: readonly string[][]): Meld[] {
  return ids.map(tilesOf);
}

export function rackOf(ids: readonly string[]): NumberTile[] {
  return tilesOf(ids);
}

/** L'esborrany del torn humà en curs, amb les fitxes de la taula d'inici del torn bloquejades. */
export function draftOf(play: Play): TurnDraft | null {
  if (phaseOf(play).kind !== 'jugador' || play.history.length === 0) return null;
  const current = play.history[play.history.length - 1];
  return {
    board: boardOf(current.board),
    rack: rackOf(current.rack),
    locked: new Set(play.board.flat()),
  };
}

/** Moviments efectius del torn en curs (els que encara són a l'historial). */
export function pendingMoves(play: Play): number {
  return Math.max(0, play.history.length - 1);
}

export type MoveRefusal = 'tercera' | 'antiga' | 'res';

export interface MoveResult {
  play: Play;
  /** Per què no s'ha fet (el moviment no compta). */
  refused?: MoveRefusal;
}

export const REFUSAL_TEXT: Record<Exclude<MoveRefusal, 'res'>, string> = {
  tercera: 'Ja tens dues fitxes a la taula. Torna’n una al faristol si vols canviar la parella.',
  antiga: 'Aquesta fitxa ja era a la taula: només pots tornar al faristol les que acabes de baixar.',
};

/**
 * En el repte breu cada gest trasllada una sola fitxa. En agafar el centre
 * d’una escala, la resta queda junta provisionalment. Partir-la sola donaria
 * trasllats de franc i invalidaria el mínim comprovat pel generador.
 */
function transferOne(draft: TurnDraft, id: string, dest: Destination): TurnDraft {
  const tile = tileOfId(id);
  const from = draft.board.findIndex((m) => m.some((t) => t.id === id));
  if (!tile || (from < 0 && !draft.rack.some((t) => t.id === id))) return draft;
  if (dest.kind === 'meld' && (from === dest.index || !draft.board[dest.index])) return draft;
  if (dest.kind === 'new' && draft.board[from]?.length === 1) return draft;
  const board = draft.board.map((m) => m.filter((t) => t.id !== id));
  const rack = draft.rack.filter((t) => t.id !== id);
  if (dest.kind === 'new') board.push([tile]);
  else if (dest.kind === 'rack') rack.push(tile);
  else {
    const row = board[dest.index];
    row.push(tile);
    row.sort((a, b) => a.kind === 'number' && b.kind === 'number' ? a.value - b.value : 0);
  }
  return { ...draft, rack, board: board.filter((row) => row.length > 0) };
}

/**
 * Mou una fitxa dins del torn humà. Una fitxa del faristol no pot entrar si
 * ja n'hi ha dues de baixades, i una fitxa que ja era a la taula no pot anar
 * al faristol. Si l'esborrany no canvia (deixar-la on era), no compta.
 */
export function applyMove(play: Play, tileId: string, destination: Destination): MoveResult {
  const draft = draftOf(play);
  if (!draft) return { play, refused: 'res' };
  const fromRack = draft.rack.some((t) => t.id === tileId);
  // Endreçar el faristol és cosa de la vista (`rackOrder`): no és cap moviment.
  if (fromRack && destination.kind === 'rack') return { play, refused: 'res' };
  if (fromRack && destination.kind !== 'rack' && playedTileIds(draft).size >= PAIR) return { play, refused: 'tercera' };
  if (!fromRack && destination.kind === 'rack' && draft.locked.has(tileId)) return { play, refused: 'antiga' };
  const next = (play.version === SINGLE_VERSION ? transferOne : moveTile)(draft, tileId, destination);
  if (next === draft) return { play, refused: 'res' };
  const saved: SavedDraft = { board: boardIds(next.board), rack: idsOf(next.rack) };
  const last = play.history[play.history.length - 1];
  if (JSON.stringify(saved) === JSON.stringify(last)) return { play, refused: 'res' };
  return { play: { ...play, history: [...play.history, saved] } };
}

/** «Desfés»: torna a l'esborrany anterior del torn (fins a la posició d'inici). */
export function undo(play: Play): Play {
  if (play.history.length <= 1) return play;
  return { ...play, history: play.history.slice(0, -1) };
}

export type ConfirmProblem = 'falten' | 'sobren' | 'invalides' | 'fitxes';

export const CONFIRM_TEXT: Record<ConfirmProblem, (placed: number) => string> = {
  falten: (placed) => `Cal baixar dues fitxes del faristol: ara n’hi ha ${placed} de 2.`,
  sobren: () => 'Només pots baixar dues fitxes del faristol.',
  invalides: () =>
    'Hi ha combinacions que no valen. Un grup són 3 o 4 fitxes del mateix número i de colors diferents; una escala, 3 o més números seguits del mateix color.',
  fitxes: () => 'La taula no quadra amb les fitxes del torn. Desfés i torna-ho a provar.',
};

export interface ConfirmCheck {
  ok: boolean;
  problem?: ConfirmProblem;
  placed: number;
  invalid: number[];
}

/**
 * Pot confirmar? Dues aportacions del faristol d'inici del torn, totes les
 * combinacions legals i exactament les mateixes fitxes (taula d'inici + les
 * dues). No mira la solució: qualsevol repartiment legal val.
 */
export function checkConfirm(play: Play): ConfirmCheck {
  const draft = draftOf(play);
  if (!draft) return { ok: false, problem: 'fitxes', placed: 0, invalid: [] };
  const placedIds = playedTileIds(draft);
  const placed = placedIds.size;
  const invalid = draft.board.flatMap((meld, i) => (isValidMeld(meld) ? [] : [i]));
  const startRack = new Set(play.player);
  const expected = [...play.board.flat(), ...play.player].sort();
  const now = [...draft.board.flat(), ...draft.rack].map((t) => t.id).sort();
  const conserved = expected.length === now.length && expected.every((id, i) => id === now[i]) && new Set(now).size === now.length;
  if (!conserved || ![...placedIds].every((id) => startRack.has(id)) || draft.rack.some((t) => draft.locked.has(t.id))) {
    return { ok: false, problem: 'fitxes', placed, invalid };
  }
  if (placed < PAIR) return { ok: false, problem: 'falten', placed, invalid };
  if (placed > PAIR) return { ok: false, problem: 'sobren', placed, invalid };
  if (invalid.length > 0) return { ok: false, problem: 'invalides', placed, invalid };
  if (play.version === SINGLE_VERSION && pendingMoves(play) < 6) return { ok: false, problem: 'fitxes', placed, invalid };
  return { ok: true, placed, invalid };
}

/**
 * Confirma el torn humà: la taula del jugador passa a ser la confirmada, tal
 * com l'ha deixada, i els moviments del torn es sumen. Si no es pot, la
 * partida no canvia (i no gasta cap torn).
 */
export function confirm(play: Play): Play {
  if (!checkConfirm(play).ok) return play;
  const draft = play.history[play.history.length - 1];
  const turnMoves = pendingMoves(play);
  return {
    ...play,
    step: play.step + 1,
    board: draft.board.map((meld) => [...meld]),
    player: [...draft.rack],
    rackOrder: play.rackOrder.filter((id) => draft.rack.includes(id)),
    history: [],
    moves: Math.min(MAX_MOVES, play.moves + turnMoves),
    turnMoves: [...play.turnMoves, turnMoves],
  };
}

/**
 * La intervenció del robot que toca: la taula passa a ser exactament la de
 * referència de després d'ell (encara que el jugador hagi repartit les fitxes
 * d'una altra manera), endreçada perquè les combinacions que no canvien es
 * quedin al seu lloc. Després del robot B torna a començar un torn humà.
 */
export function robotStep(play: Play, game: ReferenceGame): Play {
  const phase = phaseOf(play);
  if (phase.kind !== 'robot') return play;
  const target = game.states[play.step + 1];
  const board = boardIds(transitionBoard(boardOf(play.board), target.board));
  const step = play.step + 1;
  const human = phaseOf({ step, version: play.version }).kind === 'jugador';
  return {
    ...play,
    step,
    board,
    botA: idsOf(target.botA),
    botB: idsOf(target.botB),
    history: human ? [{ board, rack: [...play.player] }] : [],
  };
}

/** La fitxa que entra a la taula en aquell pas. */
export function enteringTile(game: ReferenceGame, step: number): NumberTile | null {
  const s = game.steps[step];
  return s && s.actor !== 'jugador' ? s.added[0] : null;
}

const meldKey = (meld: readonly Tile[]) => idsOf(meld).sort().join('|');

/**
 * La taula nova endreçada com l'anterior: cada combinació que no canvia es
 * queda a la mateixa posició; les noves ocupen els llocs de les que han
 * desaparegut, en l'ordre de la referència, i les que sobren van al final.
 */
export function transitionBoard(prev: readonly Meld[], next: readonly Meld[]): Meld[] {
  const nextByKey = new Map(next.map((meld) => [meldKey(meld), meld]));
  const used = new Set<string>();
  const slots: (Meld | null)[] = prev.map((meld) => {
    const key = meldKey(meld);
    const match = nextByKey.get(key);
    if (match && !used.has(key)) {
      used.add(key);
      return match;
    }
    return null;
  });
  const queue = next.filter((meld) => !used.has(meldKey(meld)));
  const out: Meld[] = [];
  for (const slot of slots) {
    if (slot) out.push(slot);
    else if (queue.length > 0) out.push(queue.shift()!);
  }
  return [...out, ...queue];
}

/** Les combinacions que no hi eren abans (per animar només el que canvia). */
export function changedMeldIndexes(prev: readonly Meld[], next: readonly Meld[]): Set<number> {
  const before = new Set(prev.map(meldKey));
  const out = new Set<number>();
  next.forEach((meld, i) => {
    if (!before.has(meldKey(meld))) out.add(i);
  });
  return out;
}

/* ---------- Pistes ---------- */

export interface Hint {
  /** Les combinacions noves o modificades de la solució de referència. */
  shape: Meld[];
  /** Les fitxes del faristol (a la silueta, requadres buits). */
  slots: Set<string>;
  /** Les fitxes de la taula que convé moure. */
  toMove: Set<string>;
}

/**
 * Les dues pistes d'un torn humà, de la solució de referència (el torn sempre
 * comença a la taula de referència). La primera és la forma de les
 * combinacions afectades, amb buits on van les fitxes del faristol; la segona,
 * les fitxes de la taula que s'han de canviar de combinació.
 */
export function hintFor(game: ReferenceGame, turn: number): Hint {
  const k = HUMAN_STEPS[turn];
  const step = game.steps[k];
  if (game.steps.length === 1) {
    const [before, after] = game.states.map((s) => s.board.map((m) => maskOfMelds([m])));
    const plan = transferPlan(before, after);
    return {
      shape: step.changed,
      slots: new Set(idsOf(step.added)),
      toMove: new Set(indexesOf(plan.moved).map((i) => ALL_TILES[i].id)),
    };
  }
  return {
    shape: step.changed,
    slots: new Set(idsOf(step.added)),
    toMove: tilesToMove(game.states[k].board, game.states[k + 1].board),
  };
}

/**
 * Les fitxes que surten de la seva combinació: de cada combinació que es
 * desfà, la part més gran es queda (és la mateixa combinació, més llarga o
 * més curta) i la resta es mou.
 */
export function tilesToMove(before: readonly Meld[], after: readonly Meld[]): Set<string> {
  const meldOf = new Map<string, number>();
  after.forEach((meld, i) => meld.forEach((t) => meldOf.set(t.id, i)));
  const out = new Set<string>();
  for (const meld of before) {
    const destinations = new Map<number, string[]>();
    for (const t of meld) {
      const to = meldOf.get(t.id) ?? -1;
      destinations.set(to, [...(destinations.get(to) ?? []), t.id]);
    }
    if (destinations.size <= 1) continue;
    const [stay] = [...destinations.entries()].sort((a, b) => b[1].length - a[1].length || a[0] - b[0])[0];
    for (const [to, ids] of destinations) if (to !== stay) ids.forEach((id) => out.add(id));
  }
  return out;
}

/** Consulta el nivell següent de pista del torn (cada nivell compta una sola vegada). */
export function askHint(play: Play): Play {
  const phase = phaseOf(play);
  if (phase.kind !== 'jugador') return play;
  const level = play.hints[phase.turn] ?? 0;
  if (level >= HINT_LEVELS) return play;
  const hints = [...play.hints];
  hints[phase.turn] = level + 1;
  return { ...play, hints, started: true };
}

export function totalHints(play: Pick<Play, 'hints'>): number {
  return play.hints.reduce((sum, n) => sum + n, 0);
}

/* ---------- Validació del desat ---------- */

/**
 * Llegeix una partida desada i la comprova contra la partida de referència:
 * les mateixes 32 fitxes, l'estat confirmat coherent amb el pas i un
 * esborrany que només barreja les fitxes del torn. Si alguna cosa no lliga,
 * null (i el repte torna a començar).
 */
export function parsePlay(raw: unknown, game: ReferenceGame): Play | null {
  const p = raw as Play | null;
  if (!p || typeof p !== 'object') return null;
  const strArr = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === 'string' && tileOfId(x) !== null);
  const board2 = (v: unknown): v is string[][] => Array.isArray(v) && v.every((m) => strArr(m) && m.length > 0);
  if (typeof p.day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(p.day)) return null;
  const version = game.steps.length === 1 ? SINGLE_VERSION : 1;
  if (p.version !== version || p.id !== game.id) return null;
  if (!Number.isInteger(p.step) || p.step < 0 || p.step > game.steps.length) return null;
  if (!board2(p.board) || !strArr(p.player) || !strArr(p.botA) || !strArr(p.botB) || !strArr(p.rackOrder)) return null;
  if (!Array.isArray(p.history) || !p.history.every((d) => d && board2(d.board) && strArr(d.rack))) return null;
  if (!Array.isArray(p.hints) || p.hints.length !== turnCount(version) || !p.hints.every((n) => Number.isInteger(n) && n >= 0 && n <= HINT_LEVELS)) return null;
  if (!Number.isInteger(p.moves) || p.moves < 0 || p.moves > MAX_MOVES) return null;
  if (!Array.isArray(p.turnMoves) || !p.turnMoves.every((n) => Number.isInteger(n) && n >= 0)) return null;
  if (typeof p.elapsedMs !== 'number' || !Number.isFinite(p.elapsedMs) || p.elapsedMs < 0) return null;

  // L'estat confirmat ha de tenir les fitxes de la referència d'aquell pas (repartides com sigui).
  const ref: RefState = game.states[p.step];
  const sameSet = (a: readonly string[], b: readonly string[]) => a.length === b.length && [...a].sort().join() === [...b].sort().join();
  if (!sameSet(p.board.flat(), idsOf(ref.board.flat()))) return null;
  if (!sameSet(p.player, idsOf(ref.player)) || !sameSet(p.botA, idsOf(ref.botA)) || !sameSet(p.botB, idsOf(ref.botB))) return null;
  if (!p.board.every((meld) => isValidMeld(boardOf([meld])[0]))) return null;

  const human = phaseOf(p).kind === 'jugador';
  if (human !== p.history.length > 0) return null;
  if (human) {
    if (version === SINGLE_VERSION && (p.moves !== 0 || p.turnMoves.length !== 0)) return null;
    const startIds = [...p.board.flat(), ...p.player];
    const startKey = boardIds(boardOf(p.board));
    if (JSON.stringify(p.history[0].board) !== JSON.stringify(startKey) || !sameSet(p.history[0].rack, p.player)) return null;
    if (version === SINGLE_VERSION && JSON.stringify(p.board) !== JSON.stringify(boardIds(ref.board))) return null;
    const locked = new Set(p.board.flat());
    for (const d of p.history) {
      if (!sameSet([...d.board.flat(), ...d.rack], startIds)) return null;
      if (d.rack.some((id) => locked.has(id))) return null;
      if (d.board.flat().filter((id) => !locked.has(id)).length > PAIR) return null;
    }
  }
  return {
    day: p.day,
    version: p.version,
    id: p.id,
    step: p.step,
    board: p.board,
    player: p.player,
    botA: p.botA,
    botB: p.botB,
    history: p.history,
    rackOrder: p.rackOrder.filter((id) => (human ? p.history[p.history.length - 1].rack : p.player).includes(id)),
    hints: p.hints,
    moves: p.moves,
    turnMoves: p.turnMoves,
    elapsedMs: p.elapsedMs,
    started: Boolean(p.started),
  };
}
