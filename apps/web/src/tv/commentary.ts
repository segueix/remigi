import { analyzeMeld, isJoker, type GameState, type Meld, type Move, type PlayCandidate, type Tile } from '@remigi/core';
import { movedBoardTileIds } from '../game/missedChances';
import { deName, displayName, listJoin, meldsName, tileName, tilesName, tilesOrCount } from './describe';

/**
 * El comentarista de la Remigi TV.
 *
 * Com a la Lliga de llegendes TV d'El Tauler, els comentaris només diuen fets
 * comprovats: el que ha passat a la taula (comparant l'estat d'abans i el de
 * després) i el que el motor del Remigi diu que es podia fer (`analyze`, la
 * millor jugada sense errors ni límits). Res d'intencions inventades.
 *
 * Dues veus: l'Èlia narra què fa cada jugador i en Grau ho analitza (els
 * errors, el que s'ha deixat, com va la partida). I com al pòquer per la
 * tele, la TV veu tots els faristols: en Grau pot dir el que el jugador
 * amaga.
 *
 * Tot és determinista (la mateixa partida dona els mateixos comentaris) i
 * pur: es pot provar sense navegador.
 */

export type Speaker = 'elia' | 'grau';

export interface Line {
  speaker: Speaker;
  text: string;
  /**
   * Un fet de rutina (robar sense jugada): surt a la pantalla però no es diu
   * en veu alta, perquè la retransmissió no es faci pesada.
   */
  quiet?: boolean;
}

export interface TurnComment {
  lines: Line[];
  /**
   * Fitxes del faristol del jugador que el motor hauria baixat i no ha baixat:
   * la pantalla les marca perquè l'espectador vegi l'error.
   */
  missed: string[];
  /** Hi ha hagut un error (jugada oblidada o molt curta). */
  error: boolean;
}

/** El que el comentarista recorda d'una partida, per no repetir-se. */
export interface CommentMemory {
  /** Jugadors dels quals ja s'ha dit que amaguen un joker. */
  jokerTold: string[];
  /** Fitxes que quedaven a cada jugador l'últim cop que se'n va avisar. */
  lowTold: Record<string, number>;
  /** Errors de cada jugador fins ara. */
  misses: Record<string, number>;
  /** Moviment de l'últim resum de la partida. */
  lastSummary: number;
}

export const EMPTY_MEMORY: CommentMemory = { jokerTold: [], lowTold: {}, misses: {}, lastSummary: 0 };

/** Cada quants moviments en Grau fa un resum de com va la partida. */
export const SUMMARY_EVERY = 8;

/** Diferència mínima de fitxes perquè una jugada curta compti com a error. */
export const SHORT_PLAY_MARGIN = 2;

export interface TurnFacts {
  /** Estat abans del moviment. */
  before: GameState;
  /** Estat després del moviment. */
  after: GameState;
  move: Move;
  /** Índex del moviment dins de la partida (0 = el primer). */
  index: number;
  /** La millor jugada del motor per a qui movia, a l'estat d'abans (null: no n'hi havia). */
  best: PlayCandidate | null;
}

/** Tria una variant de manera determinista. */
function pick<T>(options: readonly T[], seed: number): T {
  return options[Math.abs(seed) % options.length];
}

const meldKey = (meld: Meld) =>
  meld
    .map((tile) => tile.id)
    .sort()
    .join('|');

/** Fitxes de la taula `after` que no eren a `before`: les que han baixat del faristol. */
function newTiles(before: readonly Meld[], after: readonly Meld[]): Tile[] {
  const old = new Set(before.flat().map((tile) => tile.id));
  return after.flat().filter((tile) => !old.has(tile.id));
}

/** Jugades de `after` que no hi eren i que només porten fitxes noves (baixades senceres del faristol). */
function freshMelds(before: readonly Meld[], after: readonly Meld[]): Meld[] {
  const keys = new Set(before.map(meldKey));
  const old = new Set(before.flat().map((tile) => tile.id));
  return after.filter((meld) => !keys.has(meldKey(meld)) && meld.every((tile) => !old.has(tile.id)));
}

/** Com es fa la jugada respecte de la taula: reordenant-la, allargant-ne jugades o només amb jugades noves. */
function howOnBoard(before: readonly Meld[], after: readonly Meld[]): 'reordena' | 'allarga' | 'nova' {
  if (movedBoardTileIds([...before], [...after]).size > 0) return 'reordena';
  const fresh = freshMelds(before, after);
  const played = newTiles(before, after).length;
  const inFresh = fresh.reduce((sum, meld) => sum + meld.length, 0);
  return inFresh < played ? 'allarga' : 'nova';
}

/** Punts de les jugades noves (la sortida inicial). */
function openingPoints(before: readonly Meld[], after: readonly Meld[]): number {
  return freshMelds(before, after).reduce((sum, meld) => sum + analyzeMeld(meld).points, 0);
}

function plural(n: number, one: string, many: string): string {
  return n === 1 ? `${n} ${one}` : `${n} ${many}`;
}

/**
 * La frase sobre la jugada que s'ha deixat: el millor que el motor hi veia.
 * `others`: fitxes que sí s'han baixat (per no tornar-les a dir).
 */
function bestPlayText(before: GameState, best: PlayCandidate, playedIds: ReadonlySet<string> = new Set()): {
  text: string;
  tiles: Tile[];
} {
  const tiles = newTiles(before.board, best.board);
  const missing = tiles.filter((tile) => !playedIds.has(tile.id));
  const fresh = freshMelds(before.board, best.board);
  const freshCount = fresh.reduce((sum, meld) => sum + meld.length, 0);
  if (freshCount === tiles.length && fresh.length > 0) {
    return { text: `podia baixar ${meldsName(fresh)}`, tiles: missing };
  }
  const how = howOnBoard(before.board, best.board);
  const tail = how === 'reordena' ? ', movent fitxes de la taula' : how === 'allarga' ? ' a les jugades de la taula' : '';
  return { text: `podia baixar ${tilesOrCount(missing)}${tail}`, tiles: missing };
}

/** Comenta un moviment. Retorna el comentari i la memòria nova. */
export function commentTurn(facts: TurnFacts, memory: CommentMemory): { comment: TurnComment; memory: CommentMemory } {
  const { before, after, move, index, best } = facts;
  const mover = before.currentPlayer;
  const player = before.players[mover];
  const name = displayName(player.name);
  const lines: Line[] = [];
  let missed: string[] = [];
  let error = false;
  const mem: CommentMemory = {
    jokerTold: [...memory.jokerTold],
    lowTold: { ...memory.lowTold },
    misses: { ...memory.misses },
    lastSummary: memory.lastSummary,
  };
  const seed = index * 7 + mover;

  if (index === 0) {
    const names = before.players.map((p) => displayName(p.name));
    lines.push({
      speaker: 'elia',
      text: pick(
        [
          `Benvinguts a la Remigi TV! Avui juguen ${listJoin(names)}. Comença ${name}.`,
          `Bones, i benvinguts a la Remigi TV! A la taula, ${listJoin(names)}. Obre el joc ${name}.`,
          `Comença la retransmissió de la Remigi TV. S’asseuen a la taula ${listJoin(names)}, i surt ${name}.`,
        ],
        before.seed,
      ),
    });
    lines.push({
      speaker: 'grau',
      text: pick(
        [
          'Des d’aquí veiem tots els faristols, però ells no veuen els dels altres. A veure qui fa la sortida primer.',
          'Nosaltres ho veiem tot, ells només el seu faristol. Primer de tot, cal trobar els trenta punts de la sortida.',
          'Catorze fitxes per cap. Des de la grada veiem totes les mans: ja direm qui s’equivoca.',
        ],
        before.seed >> 3,
      ),
    });
  }

  if (move.type === 'draw') {
    const passes = before.bag.length === 0;
    if (best) {
      error = true;
      mem.misses[player.id] = (mem.misses[player.id] ?? 0) + 1;
      lines.push({
        speaker: 'elia',
        text: passes ? `${name} passa.` : pick([`${name} roba una fitxa.`, `${name} va al sac.`], seed),
      });
      if (!player.hasOpened) {
        const fresh = freshMelds(before.board, best.board);
        const points = openingPoints(before.board, best.board);
        missed = newTiles(before.board, best.board).map((tile) => tile.id);
        lines.push({
          speaker: 'grau',
          text: pick(
            [
              `Error! Tenia la sortida a la mà: ${meldsName(fresh)}, ${points} punts.`,
              `Se li ha escapat la sortida: amb ${meldsName(fresh)} feia ${points} punts.`,
              `Ull: la sortida hi era, ${meldsName(fresh)}, ${points} punts, i no l’ha feta.`,
            ],
            seed,
          ),
        });
        // Si no surt, pot ser que no ho hagi vist… o que s'ho guardi expressament.
        lines.push({
          speaker: 'elia',
          text: pick(
            [
              'Potser no ho ha vist… o potser prefereix reservar-se les fitxes i sortir més endavant amb més força.',
              'Qui sap si és un descuit o una estratègia: hi ha qui s’estima més no ensenyar el joc tan aviat.',
              'O no ho ha vist, o s’ho reserva. Esperar també és jugar, però té un preu: el faristol s’omple.',
              'Pot ser que no hagi trobat la combinació, o que vulgui guardar-se-la per a un moment millor.',
            ],
            seed >> 1,
          ),
        });
      } else {
        const { text, tiles } = bestPlayText(before, best);
        missed = tiles.map((tile) => tile.id);
        lines.push({
          speaker: 'grau',
          text: pick(
            [
              `Ha oblidat una jugada: ${text}.`,
              `Aquí hi havia jugada: ${text}.`,
              `Se li ha escapat: ${text}.`,
              `Una ocasió perduda: ${text}.`,
              `Compte, que no ho ha vist: ${text}.`,
            ],
            seed,
          ),
        });
      }
    } else if (passes) {
      lines.push({ speaker: 'elia', text: `${name} no pot jugar i passa: el sac és buit.`, quiet: true });
    } else {
      lines.push({
        speaker: 'elia',
        quiet: true,
        text: pick(
          [
            `${name} no té jugada i roba.`,
            `${name} no pot baixar res: roba una fitxa.`,
            `Res a fer per a ${name}: roba.`,
            `${name} ho mira per números i per colors, però no hi ha res: al sac.`,
          ],
          seed,
        ),
      });
    }
  } else {
    const played = newTiles(before.board, after.board);
    const playedIds = new Set(played.map((tile) => tile.id));
    const jokers = played.filter(isJoker).length;
    const left = after.players[mover].rack.length;
    if (!player.hasOpened) {
      const fresh = freshMelds(before.board, after.board);
      const points = openingPoints(before.board, after.board);
      lines.push({
        speaker: 'elia',
        text: pick(
          [
            `${name} fa la sortida amb ${meldsName(fresh)}: ${points} punts.`,
            `Sortida ${deName(name)}! ${meldsName(fresh)}, ${points} punts.`,
            `Ja hi és: ${name} surt amb ${meldsName(fresh)}, ${points} punts.`,
          ],
          seed,
        ),
      });
      if (points >= 50) {
        lines.push({ speaker: 'grau', text: pick(['Una sortida de luxe!', 'Quina manera d’entrar a la partida!'], seed) });
      }
    } else {
      const how = howOnBoard(before.board, after.board);
      const fresh = freshMelds(before.board, after.board);
      const what = how === 'nova' && fresh.length <= 2 ? meldsName(fresh) : tilesOrCount(played);
      const tail =
        how === 'reordena'
          ? pick([' i reordena la taula', ', desfent jugades de la taula'], seed)
          : how === 'allarga'
            ? ' a les jugades de la taula'
            : '';
      lines.push({
        speaker: 'elia',
        text: `${name} baixa ${what}${tail}.${jokers > 0 && how !== 'nova' ? ' Hi fa servir el joker.' : ''}`,
      });
    }

    if (after.status === 'finished') {
      lines.push({
        speaker: 'elia',
        text: pick(
          [
            `I amb això ${name} es queda sense fitxes. Guanya la partida!`,
            `${name} col·loca l’última fitxa. Guanya la partida!`,
            `Final! ${name} buida el faristol i guanya la partida!`,
          ],
          seed,
        ),
      });
    } else if (best) {
      /*
       * Jugada curta: el motor en baixava clarament més. Els jokers no compten:
       * guardar-ne un és sovint una decisió, no un descuit.
       */
      const nonJokers = (tiles: readonly Tile[]) => tiles.filter((tile) => !isJoker(tile)).length;
      const bestTiles = newTiles(before.board, best.board);
      if (nonJokers(bestTiles) - nonJokers(played) >= SHORT_PLAY_MARGIN) {
        error = true;
        mem.misses[player.id] = (mem.misses[player.id] ?? 0) + 1;
        const { text, tiles } = bestPlayText(before, best, playedIds);
        missed = tiles.map((tile) => tile.id);
        lines.push({
          speaker: 'grau',
          text: pick(
            [
              `Bé, però en podia baixar ${best.tilesUsed} en lloc de ${played.length}: ${text}.`,
              `Jugada curta: ${text}. Eren ${best.tilesUsed} fitxes i n’ha baixat ${played.length}.`,
              `Correcte, però hi havia més: ${text}.`,
            ],
            seed,
          ),
        });
      }
    }

    /* La jugada perfecta i llarga també es diu. */
    if (!error && after.status === 'playing' && best && played.length >= 5 && played.length >= best.tilesUsed) {
      lines.push({
        speaker: 'grau',
        text: pick(
          [
            'Jugada perfecta: no se’n podia baixar cap més.',
            'Res a dir: és exactament el que hauria fet el motor.',
            `Molt ben vist per ${name}: ho aprofita tot.`,
            'Impecable. Això és llegir bé la taula.',
          ],
          seed,
        ),
      });
    }

    // Poques fitxes: el moment de la tensió (i des de la grada, quines són).
    if (after.status === 'playing' && left <= 3 && mem.lowTold[player.id] !== left) {
      mem.lowTold[player.id] = left;
      const rack = after.players[mover].rack;
      lines.push({
        speaker: 'grau',
        text:
          left === 1
            ? `Atenció: a ${name} només li queda una fitxa, ${tileName(rack[0])}.`
            : `Compte, a ${name} només li queden ${left} fitxes: ${tilesName(rack)}.`,
      });
    }
  }

  // El joker amagat: el jugador no el veu ningú, però la TV sí.
  const rackAfter = after.players[mover].rack;
  if (
    after.status === 'playing' &&
    lines.length < 3 &&
    !mem.jokerTold.includes(player.id) &&
    rackAfter.some(isJoker)
  ) {
    mem.jokerTold.push(player.id);
    lines.push({
      speaker: 'grau',
      text: pick(
        [
          `Des de la grada veiem que ${name} guarda un joker al faristol.`,
          `Un secret que els rivals no saben: ${name} té un joker amagat.`,
        ],
        seed,
      ),
    });
  }

  // El final: com ha anat i qui s'ha deixat què.
  if (after.status === 'finished') {
    if (move.type === 'draw') {
      const winner = after.players.find((p) => p.id === after.winnerId);
      lines.push({
        speaker: 'elia',
        text: `El sac és buit i ningú no pot jugar. Guanya ${winner ? displayName(winner.name) : 'qui té menys punts'}, amb menys punts a la mà.`,
      });
    }
    const rest = after.players
      .filter((p) => p.id !== after.winnerId)
      .map((p) => `${displayName(p.name)} es queda amb ${plural(p.rack.length, 'fitxa', 'fitxes')}`);
    const errors = after.players
      .filter((p) => (mem.misses[p.id] ?? 0) > 0)
      .map((p) => `${mem.misses[p.id]} ${deName(displayName(p.name))}`);
    lines.push({
      speaker: 'grau',
      text: `${listJoin(rest)}.${errors.length > 0 ? ` Errades de la partida: ${listJoin(errors)}.` : ' Ningú no s’ha deixat cap jugada. Partida neta!'}`,
    });
  } else if (!error && lines.length < 2 && index - mem.lastSummary >= SUMMARY_EVERY) {
    mem.lastSummary = index;
    lines.push({ speaker: 'grau', text: summary(after) });
  }

  return { comment: { lines, missed, error }, memory: mem };
}

/** Com va la partida: fitxes al sac, qui va al davant i qui encara no ha sortit. */
export function summary(state: GameState): string {
  const counts = state.players.map((p) => p.rack.length);
  const fewest = Math.min(...counts);
  const leaders = state.players.filter((p) => p.rack.length === fewest).map((p) => displayName(p.name));
  const closed = state.players.filter((p) => !p.hasOpened).map((p) => displayName(p.name));
  const bag =
    state.bag.length === 0
      ? 'El sac ja és buit.'
      : state.bag.length === 1
        ? 'Queda 1 fitxa al sac.'
        : `Queden ${state.bag.length} fitxes al sac.`;
  const lead =
    leaders.length === 1
      ? `Va al davant ${leaders[0]}, amb ${plural(fewest, 'fitxa', 'fitxes')}.`
      : `${listJoin(leaders)} van empatats, amb ${plural(fewest, 'fitxa', 'fitxes')}.`;
  const notYet =
    closed.length === 0
      ? ''
      : closed.length === 1
        ? ` ${closed[0]} encara no ha fet la sortida.`
        : ` ${listJoin(closed)} encara no han fet la sortida.`;
  return `${bag} ${lead}${notYet}`;
}
