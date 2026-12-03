import {
  INITIAL_MELD_POINTS,
  analyzeMeld,
  isValidMeld,
  type GameState,
  type Meld,
  type Move,
  type Tile,
} from '@remigi/core';

/**
 * Còpia de treball del torn del jugador humà.
 *
 * Mentre dura el torn, l'usuari mou fitxes lliurement entre el seu faristol i la
 * taula, i la taula **pot quedar temporalment invàlida** (és normal: per partir
 * una escala en dues cal passar per estats intermedis). El motor no s'assabenta
 * de res fins que es prem «Acabar jugada»: aleshores rep la taula sencera i
 * decideix. Aquí no es dupliquen les regles del joc; només s'impedeix el que ni
 * tan sols té sentit intentar (endur-se cap al faristol una fitxa que ja era a
 * la taula abans del torn).
 */
export interface TurnDraft {
  board: Meld[];
  rack: Tile[];
  /** Fitxes que ja eren a la taula quan ha començat el torn: no es poden agafar. */
  locked: ReadonlySet<string>;
  /** Darrera fitxa que ha baixat del faristol i continua a la taula. */
  lastPlacedTileId?: string;
}

export type Destination =
  | {
      kind: 'rack';
      /**
       * Forat del faristol on deixar-la (0 = davant de tot). És **cosa de la
       * vista**: l'esborrany només mira quines fitxes tens a la mà, no en quin
       * ordre les tens escampades (vegeu `rackOrder.ts`), i per això aquí
       * s'ignora.
       */
      index?: number;
    }
  | { kind: 'meld'; index: number }
  /** Una jugada nova, al final de la taula. */
  | { kind: 'new' };

export function startTurn(state: GameState, playerIndex: number): TurnDraft {
  return {
    board: state.board.map((meld) => [...meld]),
    rack: [...state.players[playerIndex].rack],
    locked: new Set(state.board.flat().map((tile) => tile.id)),
  };
}

/**
 * L'esborrany tal com es desa amb la partida: on tenies cada fitxa (taula i
 * faristol) a mig torn. Només els identificadors: les fitxes es tornen a
 * prendre de la partida en restaurar-lo, i així un desat manipulat no pot
 * inventar-ne cap.
 */
export interface SavedDraft {
  /** Torn i jugador de la partida quan es va desar: si no coincideixen, no val. */
  turn: number;
  player: number;
  board: string[][];
  rack: string[];
  lastPlacedTileId?: string;
}

export function serializeDraft(draft: TurnDraft, state: GameState): SavedDraft {
  return {
    turn: state.turn,
    player: state.currentPlayer,
    board: draft.board.map((meld) => meld.map((tile) => tile.id)),
    rack: draft.rack.map((tile) => tile.id),
    lastPlacedTileId: draft.lastPlacedTileId,
  };
}

/**
 * Torna a posar el torn tal com el jugador el va deixar (fitxes a mig
 * col·locar incloses), o `null` si el desat no lliga amb la partida: un altre
 * torn, una altra fitxa, una fitxa que ja era a la taula endut al faristol...
 * Davant del dubte, el torn torna a començar net.
 */
export function restoreDraft(state: GameState, saved: unknown): TurnDraft | null {
  if (typeof saved !== 'object' || saved === null) return null;
  const s = saved as Partial<SavedDraft>;
  if (s.turn !== state.turn || s.player !== state.currentPlayer) return null;
  if (state.status !== 'playing' || state.players[state.currentPlayer]?.kind !== 'human') return null;
  if (!Array.isArray(s.board) || !Array.isArray(s.rack)) return null;
  if (!s.board.every((meld) => Array.isArray(meld) && meld.length > 0 && meld.every((id) => typeof id === 'string'))) {
    return null;
  }
  if (!s.rack.every((id) => typeof id === 'string')) return null;
  const fresh = startTurn(state, state.currentPlayer);
  const byId = new Map([...fresh.board.flat(), ...fresh.rack].map((tile) => [tile.id, tile]));
  const savedIds = [...s.board.flat(), ...s.rack];
  // Exactament les mateixes fitxes, cap de més ni de menys ni repetida.
  if (savedIds.length !== byId.size || new Set(savedIds).size !== savedIds.length) return null;
  if (!savedIds.every((id) => byId.has(id))) return null;
  // Les fitxes que ja eren a la taula no poden haver tornat al faristol.
  if (s.rack.some((id) => fresh.locked.has(id))) return null;
  const lastPlaced = s.lastPlacedTileId;
  const lastPlacedTileId = typeof lastPlaced === 'string' && !fresh.locked.has(lastPlaced)
    && s.board.some((meld) => meld.includes(lastPlaced))
    ? lastPlaced
    : undefined;
  return {
    board: s.board.map((meld) => meld.map((id) => byId.get(id)!)),
    rack: s.rack.map((id) => byId.get(id)!),
    locked: fresh.locked,
    lastPlacedTileId,
  };
}

/** Fitxes que el jugador ha posat a la taula durant aquest torn. */
export function playedTileIds(draft: TurnDraft): Set<string> {
  return new Set(
    draft.board
      .flat()
      .map((tile) => tile.id)
      .filter((id) => !draft.locked.has(id)),
  );
}

export function hasChanges(draft: TurnDraft): boolean {
  return playedTileIds(draft).size > 0;
}

/**
 * Insereix la fitxa a la posició que fa vàlida la jugada, si n'hi ha cap. Per
 * exemple, un 6 vermell entra sol a l'esquerra de [7,8,9] i a la dreta de
 * [3,4,5]. Si cap posició no la fa vàlida, va al final i l'usuari veurà la
 * jugada marcada com a incorrecta.
 *
 * Un joker pot entrar per totes dues puntes d'una escala: llavors es tria la
 * que dona més punts (9-10 + joker és 9-10-11, no 8-9-10), que és la que ajuda
 * a la sortida inicial. Si l'usuari el vol a l'altra punta, el pot girar
 * deixant-lo a la mateixa jugada (vegeu `moveTile`).
 */
export function insertSmart(meld: Meld, tile: Tile): Meld {
  let best: { meld: Meld; points: number } | null = null;
  for (let i = 0; i <= meld.length; i++) {
    const candidate = [...meld.slice(0, i), tile, ...meld.slice(i)];
    const info = analyzeMeld(candidate);
    if (info.valid && (!best || info.points > best.points)) best = { meld: candidate, points: info.points };
  }
  if (best) return best.meld;
  /*
   * Cap posició no fa la jugada vàlida. Si el que hi ha és material d'escala
   * (mateix color, valors sense repetir), s'endreça igualment per valor: una
   * escala a mig fer amb una o dues fitxes mai no pot ser «vàlida», però el 5
   * ha de quedar abans del 7 encara que el 6 arribi més tard.
   */
  return tidyRun([...meld, tile]) ?? [...meld, tile];
}

/**
 * Endreça material d'escala: números del mateix color ordenats per valor, amb
 * els jokers omplint els forats d'esquerra a dreta i els que sobren al final
 * (o al principi, si l'escala ja acaba en 13). Retorna null si allò no és
 * material d'escala (colors barrejats o valors repetits): llavors l'ordre no
 * vol dir res i no s'ha de tocar.
 */
function tidyRun(meld: Meld): Meld | null {
  const numbers = meld.filter((t): t is Tile & { kind: 'number' } => t.kind === 'number');
  const jokers = meld.filter((t) => t.kind === 'joker');
  if (numbers.length === 0) return null;
  if (!numbers.every((t) => t.color === numbers[0].color)) return null;
  const sorted = [...numbers].sort((a, b) => a.value - b.value);
  if (new Set(sorted.map((t) => t.value)).size !== sorted.length) return null;

  const pending = [...jokers];
  const arranged: Meld = [sorted[0]];
  for (let i = 1; i < sorted.length; i++) {
    let gap = sorted[i].value - sorted[i - 1].value - 1;
    while (gap > 0 && pending.length > 0) {
      arranged.push(pending.shift()!);
      gap--;
    }
    arranged.push(sorted[i]);
  }
  // Els jokers que sobren allarguen l'escala per on es pugui.
  const last = sorted[sorted.length - 1].value;
  while (pending.length > 0) {
    if (last + (arranged.length - arranged.indexOf(sorted[sorted.length - 1])) <= 13) {
      arranged.push(pending.shift()!);
    } else {
      arranged.unshift(pending.shift()!);
    }
  }
  return arranged;
}

/**
 * Mou una fitxa a una destinació. Si la fitxa no es pot moure (no existeix, o
 * és de la taula i es vol tornar al faristol), retorna el mateix esborrany.
 */
interface AutoMeldOptions {
  /**
   * Abans d'haver obert no es poden reutilitzar jugades que ja eren a la
   * taula. Les jugades noves del torn, en canvi, sí que es poden continuar.
   */
  canRearrangeBoard?: boolean;
}

/**
 * Busca la millor jugada on una fitxa pot entrar amb un doble toc.
 *
 * Prioritat:
 * 1. si la fitxa tocada ja és a la taula, ajunta-la amb l'última que ha baixat
 *    del faristol si poden quedar a la mateixa jugada;
 * 2. una jugada nova que el jugador ja està construint durant aquest torn;
 * 3. una altra jugada compatible de la taula.
 *
 * Dins de cada grup de prioritat es prefereix deixar una jugada vàlida, però
 * també s'accepta una construcció parcial coherent. Això permet encadenar
 * dobles tocs sense que una jugada antiga "robi" una fitxa que l'usuari estava
 * fent servir per completar la nova.
 */
export function findAutoMeldIndex(
  draft: TurnDraft,
  tileId: string,
  options: AutoMeldOptions = {},
): number | null {
  const tile = findTile(draft, tileId);
  if (!tile) return null;

  const sourceIndex = draft.board.findIndex((meld) =>
    meld.some((candidate) => candidate.id === tileId),
  );
  const canRearrangeBoard = options.canRearrangeBoard ?? true;
  const preferredTileId = sourceIndex >= 0 ? draft.lastPlacedTileId : undefined;

  /*
   * Un automatisme no ha de trencar la jugada d'on surt una fitxa de la
   * taula. Si l'origen és una jugada nova d'aquest torn, es permet continuar
   * reorganitzant-la; si conté fitxes antigues, el que hi queda ha de ser
   * vàlid per si sol.
   */
  if (sourceIndex >= 0 && !isNewTurnMeld(draft, draft.board[sourceIndex])) {
    if (!canRearrangeBoard) return null;
    const remaining = removeFromMeld(draft.board[sourceIndex], tileId);
    if (!remaining.every((meld) => isValidMeld(meld))) return null;
  }

  const candidates: Array<{
    index: number;
    inProgress: boolean;
    valid: boolean;
  }> = [];

  for (let index = 0; index < draft.board.length; index++) {
    if (index === sourceIndex) continue;
    const target = draft.board[index];
    const inProgress = isNewTurnMeld(draft, target);

    // Abans de la sortida inicial només es poden continuar jugades pròpies noves.
    if (!canRearrangeBoard && !inProgress) continue;

    const inserted = insertIntoMeld(target, tile);
    const valid = inserted.every((meld) => isValidMeld(meld));
    const plausible =
      inserted.length > 0 &&
      inserted.every((meld) => isValidMeld(meld) || isPlausibleOpenMeld(meld));

    if (!valid && !plausible) continue;
    if (preferredTileId && inserted.some((meld) =>
      meld.some((candidate) => candidate.id === preferredTileId)
      && meld.some((candidate) => candidate.id === tileId),
    )) return index;
    candidates.push({ index, inProgress, valid });
  }

  return (
    candidates.find((candidate) => candidate.inProgress && candidate.valid)?.index ??
    candidates.find((candidate) => candidate.inProgress)?.index ??
    candidates.find((candidate) => candidate.valid)?.index ??
    candidates[0]?.index ??
    null
  );
}

/** Jugada creada només amb fitxes baixades durant el torn actual. */
function isNewTurnMeld(draft: TurnDraft, meld: Meld): boolean {
  return meld.length > 0 && meld.every((tile) => !draft.locked.has(tile.id));
}

function isPlausibleOpenMeld(meld: Meld): boolean {
  if (meld.length === 0 || meld.length > 2) return false;
  const numbers = meld.filter(
    (tile): tile is Extract<Tile, { kind: 'number' }> => tile.kind === 'number',
  );
  if (numbers.length === 0) return false;
  if (numbers.length !== meld.length) return true; // un joker pot completar qualsevol dels dos patrons

  const sameValue = numbers.every((tile) => tile.value === numbers[0].value);
  const differentColors = new Set(numbers.map((tile) => tile.color)).size === numbers.length;
  if (sameValue && differentColors) return true;

  const sameColor = numbers.every((tile) => tile.color === numbers[0].color);
  const values = numbers.map((tile) => tile.value).sort((a, b) => a - b);
  if (!sameColor || new Set(values).size !== values.length) return false;

  /*
   * També acceptem una parella amb un únic forat (5-7): el 6 o un joker la
   * poden completar al toc següent. Més separació ja seria massa ambigua.
   */
  return values[values.length - 1] - values[0] <= 2;
}

/**
 * Si es treu una fitxa de dins d'una escala, les dues bandes passen a ser dues
 * jugades independents. Així 1-2-3-4-5-6-7 menys el 4 es converteix en
 * 1-2-3 i 5-6-7, en lloc de quedar enganxat com 1-2-3-5-6-7.
 */
function removeFromMeld(meld: Meld, tileId: string): Meld[] {
  const tileIndex = meld.findIndex((tile) => tile.id === tileId);
  if (tileIndex < 0) return [meld];

  const info = analyzeMeld(meld);
  if (info.valid && info.kind === 'run' && tileIndex > 0 && tileIndex < meld.length - 1) {
    return [meld.slice(0, tileIndex), meld.slice(tileIndex + 1)];
  }

  const remaining = meld.filter((tile) => tile.id !== tileId);
  return remaining.length > 0 ? [remaining] : [];
}

/**
 * Afegir una còpia repetida al mig d'una escala la parteix en les dues
 * escales que defineixen les dues còpies. Ex.: 1-2-3-4-5 + un altre 3 dona
 * 1-2-3 i 3-4-5; 1-2-3 + un altre 2 dona 1-2 i 2-3.
 *
 * Amb jokers també: cada posició val el número que hi toca, i 3-4-J-6-7 + un
 * altre 4 dona 3-4 i 4-J-6-7 (abans la fitxa anava a parar al final i
 * l'escala ja no s'endreçava). El número que fa el joker no la parteix: hi
 * entra al seu lloc i el joker passa a una punta (3-4-J-6-7 + el 5 dona
 * 3-4-5-6-7-J), per poder-lo endur a una altra jugada.
 */
function insertIntoMeld(meld: Meld, tile: Tile): Meld[] {
  const info = analyzeMeld(meld);
  if (info.valid && info.kind === 'run' && tile.kind === 'number') {
    const anchorIndex = meld.findIndex((candidate) => candidate.kind === 'number');
    const anchor = meld[anchorIndex];
    if (anchor.kind === 'number' && anchor.color === tile.color) {
      // El número de cada posició surt de la primera fitxa numerada.
      const duplicateIndex = tile.value - (anchor.value - anchorIndex);
      if (
        duplicateIndex > 0 &&
        duplicateIndex < meld.length - 1 &&
        meld[duplicateIndex].kind === 'number'
      ) {
        return [
          meld.slice(0, duplicateIndex + 1),
          [tile, ...meld.slice(duplicateIndex + 1)],
        ];
      }
    }
  }
  return [insertSmart(meld, tile)];
}

/**
 * Mou una fitxa a una destinació. Si la fitxa no es pot moure (no existeix, o
 * és de la taula i es vol tornar al faristol), retorna el mateix esborrany.
 */
export function moveTile(draft: TurnDraft, tileId: string, destination: Destination): TurnDraft {
  const tile = findTile(draft, tileId);
  if (!tile) return draft;
  if (destination.kind === 'rack' && draft.locked.has(tileId)) return draft;

  const removedFrom = draft.board.findIndex((meld) => meld.some((candidate) => candidate.id === tileId));
  // Tornar a deixar una fitxa exactament a la mateixa jugada no ha de partir-la
  // ni reconstruir-la: és la mateixa operació. L'excepció és el joker d'una
  // punta, que passa a l'altra punta (8-9-10 → 9-10-11).
  if (destination.kind === 'meld' && removedFrom === destination.index) {
    const flipped = flipJoker(draft.board[removedFrom], tileId);
    if (!flipped) return draft;
    return {
      ...draft,
      board: draft.board.map((meld, index) => (index === removedFrom ? flipped : meld)),
    };
  }

  const rack = draft.rack.filter((candidate) => candidate.id !== tileId);
  const replacements =
    removedFrom >= 0 ? removeFromMeld(draft.board[removedFrom], tileId) : [];
  const board =
    removedFrom >= 0
      ? draft.board.flatMap((meld, index) => (index === removedFrom ? replacements : [meld]))
      : [...draft.board];

  if (destination.kind === 'rack') {
    const lastPlacedTileId = draft.lastPlacedTileId === tileId ? undefined : draft.lastPlacedTileId;
    return { ...draft, board, rack: [...rack, tile], lastPlacedTileId };
  }
  const lastPlacedTileId = removedFrom < 0 ? tileId : draft.lastPlacedTileId;
  if (destination.kind === 'new') {
    return { ...draft, board: [...board, [tile]], rack, lastPlacedTileId };
  }

  const target = adjustIndex(destination.index, removedFrom, replacements.length);
  if (target < 0 || target >= board.length) return draft;
  const inserted = insertIntoMeld(board[target], tile);
  return {
    ...draft,
    board: [...board.slice(0, target), ...inserted, ...board.slice(target + 1)],
    rack,
    lastPlacedTileId,
  };
}

/**
 * Passa un joker d'una punta de la jugada a l'altra. Retorna null si la fitxa
 * no és un joker d'una punta, o si girar-lo trencaria una jugada vàlida
 * (11-12-13 no pot créixer per la dreta). En una jugada a mig fer es gira
 * igualment: és l'usuari qui decideix cap on la vol continuar.
 */
function flipJoker(meld: Meld, tileId: string): Meld | null {
  const index = meld.findIndex((tile) => tile.id === tileId);
  if (index < 0 || meld[index].kind !== 'joker' || meld.length < 2) return null;
  const rest = meld.filter((tile) => tile.id !== tileId);
  let flipped: Meld;
  if (index === 0) flipped = [...rest, meld[index]];
  else if (index === meld.length - 1) flipped = [meld[index], ...rest];
  else return null;
  if (isValidMeld(meld) && !isValidMeld(flipped)) return null;
  return flipped;
}

/**
 * L'índex de destinació es refereix a la taula d'abans de treure la fitxa.
 * La jugada d'origen pot desaparèixer (-1 posició), quedar igual o partir-se
 * en dues (+1 posició).
 */
function adjustIndex(index: number, removedFrom: number, replacementCount: number): number {
  if (removedFrom < 0 || index <= removedFrom) return index;
  return index + replacementCount - 1;
}

function findTile(draft: TurnDraft, tileId: string): Tile | undefined {
  return draft.rack.find((t) => t.id === tileId) ?? draft.board.flat().find((t) => t.id === tileId);
}

/** Índexs de les jugades que ara mateix no són vàlides. */
export function invalidMeldIndexes(draft: TurnDraft): Set<number> {
  const invalid = new Set<number>();
  draft.board.forEach((meld, index) => {
    if (!isValidMeld(meld)) invalid.add(index);
  });
  return invalid;
}

/**
 * Punts de les jugades noves, que és el que compta per a la sortida inicial de
 * 30 punts. Les jugades que contenen fitxes que ja eren a la taula no hi
 * sumen: el motor no deixa tocar la taula abans d'obrir.
 */
export function openingPoints(draft: TurnDraft): number {
  return draft.board
    .filter((meld) => meld.every((tile) => !draft.locked.has(tile.id)))
    .reduce((sum, meld) => sum + analyzeMeld(meld).points, 0);
}

export function missingOpeningPoints(draft: TurnDraft): number {
  return Math.max(0, INITIAL_MELD_POINTS - openingPoints(draft));
}

export function toMove(draft: TurnDraft): Move {
  return { type: 'play', board: draft.board };
}
