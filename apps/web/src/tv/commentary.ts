import { analyzeMeld, isJoker, type GameState, type Meld, type Move, type PlayCandidate, type Tile } from '@remigi/core';
import { movedBoardTileIds } from '../game/missedChances';
import type { TvOrigin } from './archive';
import { deName, displayName, listJoin, meldsName, tileName, tilesName, tilesOrCount } from './describe';
import { SHORT_PLAY_MARGIN, accuracyPercent, judgeTurn } from './judge';
import { pickVariant } from './variety';

export { SHORT_PLAY_MARGIN };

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
  /** Frase fixa que es pot tornar a fer servir en altres revisions. */
  reuseAudio?: boolean;
  /**
   * Un fet de rutina (robar sense jugada): surt a la pantalla però no es diu
   * en veu alta, perquè la retransmissió no es faci pesada.
   */
  quiet?: boolean;
  /**
   * Quan es diu respecte del moviment, perquè les explicacions vagin
   * sincronitzades amb el que es veu: `abans` (la presentació), `durant`
   * (l'Èlia narra mentre el jugador mou les fitxes) o, per defecte, després
   * (en Grau ho analitza amb la jugada a la vista i les fitxes marcades).
   */
  at?: 'abans' | 'durant';
  /**
   * Parla de la jugada que s'ha deixat (l'errada): al resum, si la mateixa
   * peça ja s'ha preguntat en un torn anterior, no es torna a dir.
   */
  miss?: boolean;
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
  /** Torns de cada jugador en què hi havia alguna jugada (per a la precisió). */
  decisions?: Record<string, number>;
  /** Moviment de l'últim resum de la partida. */
  lastSummary: number;
}

export const EMPTY_MEMORY: CommentMemory = { jokerTold: [], lowTold: {}, misses: {}, decisions: {}, lastSummary: 0 };

/** Cada quants moviments en Grau fa un resum de com va la partida. */
export const SUMMARY_EVERY = 8;

/**
 * De quina partida es tracta. Si és una partida del jugador (`focusId`, el
 * seu id), la retransmissió és la seva: la presentació ho diu, en Grau li
 * parla directament dels errors i al final se'n diu la precisió.
 */
export interface CommentContext {
  origin?: TvOrigin;
  focusId?: string;
  /**
   * Resum de moments destacats (`highlights.ts`): la presentació la fa el
   * resum, i com que no es comenten tots els torns, la precisió final és la de
   * tota la partida (`accuracy`), no la comptada als torns comentats.
   */
  summary?: boolean;
  accuracy?: { accuracy: number; errors: number; decisions: number };
}

/** Com es diu cada tipus de partida a la presentació. */
const ORIGIN_PHRASES: Record<TvOrigin, string> = {
  lliure: 'una partida lliure',
  repte: 'una partida del repte',
  lliga: 'una jornada de la lliga',
  dia: 'la partida del dia',
  directe: 'una partida en directe',
};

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
  /** La partida que es comenta (per defecte, una de bots sense protagonista). */
  context?: CommentContext;
}

/** Tria una variant de manera determinista (amb la sal de la partida: vegeu `variety.ts`). */
const pick = pickVariant;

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

const upperFirst = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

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

/** La jugada que hi havia, en paraules («podia baixar…»): per explicar la solució del «Ho veus?». */
export function solutionText(before: GameState, best: PlayCandidate): string {
  return bestPlayText(before, best).text;
}

/** Comenta un moviment. Retorna el comentari i la memòria nova. */
export function commentTurn(facts: TurnFacts, memory: CommentMemory): { comment: TurnComment; memory: CommentMemory } {
  const { before, after, move, index, best, context = {} } = facts;
  const mover = before.currentPlayer;
  const player = before.players[mover];
  const name = displayName(player.name);
  const focus = context.focusId ? before.players.find((p) => p.id === context.focusId) : undefined;
  const focusName = focus ? displayName(focus.name) : '';
  /* Torn del protagonista: en Grau li parla de tu a tu. */
  const isFocus = focus !== undefined && focus.id === player.id;
  const verdict = judgeTurn(before, after, move, best);
  const lines: Line[] = [];
  let missed: string[] = [];
  let error = false;
  const mem: CommentMemory = {
    jokerTold: [...memory.jokerTold],
    lowTold: { ...memory.lowTold },
    misses: { ...memory.misses },
    decisions: { ...(memory.decisions ?? {}) },
    lastSummary: memory.lastSummary,
  };
  if (verdict.decision) mem.decisions![player.id] = (mem.decisions![player.id] ?? 0) + 1;
  const seed = index * 7 + mover;

  if (index === 0 && context.summary) {
    // La presentació del resum ja s'ha fet (vegeu `summaryIntro`).
  } else if (index === 0 && focus) {
    const rivals = before.players.filter((p) => p.id !== focus.id).map((p) => displayName(p.name));
    const what = ORIGIN_PHRASES[context.origin ?? 'lliure'];
    lines.push({
      speaker: 'elia',
      at: 'abans',
      text: pick(
        [
          `Benvinguts a la Remigi TV! Avui repassem ${what} de ${focusName}, contra ${listJoin(rivals)}. Comença ${name}.`,
          `Bones, i benvinguts a la Remigi TV! Tenim ${what} de ${focusName}: a la taula, ${listJoin(rivals)} i ${focusName}. Obre el joc ${name}.`,
          `Comença la Remigi TV, i avui la protagonista és ${what} de ${focusName}, contra ${listJoin(rivals)}. Surt ${name}.`,
          `Llums, càmera i fitxes! A la Remigi TV, ${what} de ${focusName}, contra ${listJoin(rivals)}. Obre ${name}.`,
          `Hola a tothom i benvinguts! Sobre el tapet, ${what} de ${focusName}. Rivals: ${listJoin(rivals)}. El primer torn és ${deName(name)}.`,
          `Aquí la Remigi TV. Avui ens toca ${what} de ${focusName}, i davant hi té ${listJoin(rivals)}. Comença ${name}.`,
          `Bon dia, bona tarda o bona nit, segons quan ens mireu! Repassem ${what} de ${focusName}, contra ${listJoin(rivals)}. Surt ${name}.`,
          `Tenim partida! Repassem ${what} de ${focusName}, amb ${listJoin(rivals)} a la taula. Les fitxes ja estan repartides i comença ${name}.`,
        ],
        before.seed,
      ),
    });
    lines.push({
      speaker: 'grau',
      at: 'abans',
      text: pick(
        [
          `${focusName}, mirarem amb lupa cada jugada teva: les bones i les que s’han escapat. Des d’aquí veiem tots els faristols.`,
          `Repassarem la partida torn a torn, ${focusName}. Quan hi hagi una jugada millor, t’ho direm: així s’aprèn.`,
          `Veiem totes les mans, també les dels rivals de ${focusName}. A veure quantes jugades se’ns escapen.`,
          `${focusName}, avui fem de lupa: cada torn, si hi havia alguna cosa millor, us ho direm.`,
          `Des de la grada tenim avantatge, ${focusName}: veiem tots els faristols. Comptarem les jugades bones i les que s’escapen.`,
          `Aquesta partida té història, ${focusName}. Anirem a poc a poc, que les millors jugades sovint s’amaguen.`,
          `Prepara’t, ${focusName}: no et perdonarem cap descuit. Però tampoc no ens deixarem cap jugada bona per aplaudir.`,
        ],
        before.seed >> 3,
      ),
    });
  } else if (index === 0) {
    const names = before.players.map((p) => displayName(p.name));
    lines.push({
      speaker: 'elia',
      at: 'abans',
      text: pick(
        [
          `Benvinguts a la Remigi TV! Avui juguen ${listJoin(names)}. Comença ${name}.`,
          `Bones, i benvinguts a la Remigi TV! A la taula, ${listJoin(names)}. Obre el joc ${name}.`,
          `Comença la retransmissió de la Remigi TV. S’asseuen a la taula ${listJoin(names)}, i surt ${name}.`,
          `Hola i benvinguts a la Remigi TV! Partida a ${names.length}: ${listJoin(names)}. Comença ${name}.`,
          `Llums enceses a la Remigi TV! Juguen ${listJoin(names)}, i el primer torn és ${deName(name)}.`,
          `Aquí comença una nova partida de la Remigi TV, amb ${listJoin(names)}. Obre ${name}.`,
        ],
        before.seed,
      ),
    });
    lines.push({
      speaker: 'grau',
      at: 'abans',
      text: pick(
        [
          'Des d’aquí veiem tots els faristols, però ells no veuen els dels altres. A veure qui fa la sortida primer.',
          'Nosaltres ho veiem tot, ells només el seu faristol. Primer de tot, cal trobar els trenta punts de la sortida.',
          'Catorze fitxes per cap. Des de la grada veiem totes les mans: ja direm qui s’equivoca.',
          'Partida nova, fitxes noves. Des d’aquí ho veiem tot: ja avisarem quan algú es deixi una jugada.',
          'Primer objectiu de tothom: els trenta punts de la sortida. A veure qui els troba abans.',
          'Comença el ball de fitxes. Nosaltres veiem totes les mans, i això sempre dona joc.',
        ],
        before.seed >> 3,
      ),
    });
  }

  if (move.type === 'draw') {
    const passes = before.bag.length === 0;
    if (best && verdict.error) {
      error = true;
      mem.misses[player.id] = (mem.misses[player.id] ?? 0) + 1;
      lines.push({
        speaker: 'elia',
        at: 'durant',
        text: passes
          ? pick([`${name} passa.`, `${name} no juga i passa.`], seed)
          : pick(
              [
                `${name} roba una fitxa.`,
                `${name} va al sac.`,
                `${name} decideix robar.`,
                `${name} allarga la mà cap al sac.`,
                `${name} ho mira una estona… i roba.`,
                `${name} s’ho rumia, però acaba robant.`,
                `${name} tria el sac.`,
                `Torn ${deName(name)}: roba.`,
                `${name} no baixa res i roba una fitxa.`,
              ],
              seed,
            ),
      });
      if (!player.hasOpened) {
        const fresh = freshMelds(before.board, best.board);
        const points = openingPoints(before.board, best.board);
        missed = newTiles(before.board, best.board).map((tile) => tile.id);
        lines.push({
          speaker: 'grau',
          miss: true,
          text: pick(
            [
              `Error! Tenia la sortida a la mà: ${meldsName(fresh)}, ${points} punts.`,
              `Se li ha escapat la sortida: amb ${meldsName(fresh)} feia ${points} punts.`,
              `Ull: la sortida hi era, ${meldsName(fresh)}, ${points} punts, i no l’ha feta.`,
              `Hi havia sortida: ${meldsName(fresh)}. Sumaven ${points} punts.`,
              `Amb ${meldsName(fresh)} tenia ${points} punts: la sortida era seva, i l’ha deixada passar.`,
              `Quina llàstima: ${meldsName(fresh)} i ${points} punts. La sortida era a tocar.`,
              `Des de la grada ho vèiem clar: ${meldsName(fresh)}, ${points} punts, sortida feta. Però no.`,
              `La sortida hi era i no ha sortit: ${meldsName(fresh)}, ${points} punts.`,
            ],
            seed,
          ),
        });
        // Si no surt, pot ser que no ho hagi vist… o que s'ho guardi expressament.
        lines.push({
          speaker: 'elia',
          miss: true,
          text: pick(
            [
              'Potser no ho ha vist… o potser prefereix reservar-se les fitxes i sortir més endavant amb més força.',
              'Qui sap si és un descuit o una estratègia: hi ha qui s’estima més no ensenyar el joc tan aviat.',
              'O no ho ha vist, o s’ho reserva. Esperar també és jugar, però té un preu: el faristol s’omple.',
              'Pot ser que no hagi trobat la combinació, o que vulgui guardar-se-la per a un moment millor.',
              'Potser és un descuit, o potser una estratègia: guardar-se les fitxes i no donar pistes als rivals.',
              'No sabem si no ho ha vist o si s’ho reserva, però cada torn sense sortir pesa.',
              'Descuit o estratègia? Hi ha qui prefereix guardar el joc per sorprendre més tard.',
            ],
            seed >> 1,
          ),
        });
      } else {
        const { text, tiles } = bestPlayText(before, best);
        missed = tiles.map((tile) => tile.id);
        lines.push({
          speaker: 'grau',
          miss: true,
          text: isFocus
            ? pick(
                [
                  `${name}, aquí t’has deixat una jugada: ${text}.`,
                  `Atura’t aquí, ${name}: ${text}. És de les que s’aprenen.`,
                  `Fixa-t’hi, ${name}: en comptes de robar, ${text}.`,
                  `${name}, aquesta se t’ha escapat: ${text}.`,
                  `Mira-ho bé, ${name}: ${text}. La propera la veuràs.`,
                  `Aquí, ${name}, no calia robar: ${text}.`,
                  `${name}, la tenies: ${text}. Robar no era l’única opció.`,
                  `Ui, ${name}: ${text}. Aquesta et l’apuntem per a la propera.`,
                  `Una de les bones, ${name}: ${text}. Val la pena repassar-la.`,
                  `${name}, abans d’anar al sac, mira-ho dues vegades: ${text}.`,
                ],
                seed,
              )
            : pick(
            [
              `Ha oblidat una jugada: ${text}.`,
              `Aquí hi havia jugada: ${text}.`,
              `Se li ha escapat: ${text}.`,
              `Una ocasió perduda: ${text}.`,
              `Compte, que no ho ha vist: ${text}.`,
              `Llàstima: ${text}.`,
              `Des de la grada es veia clar: ${text}.`,
              `Roba, però no calia: ${text}.`,
              `Ai, ai, ai: ${text}.`,
              `S’ho ha deixat a la mà: ${text}.`,
              `Una oportunitat que vola: ${text}.`,
              `El sac no era l’única opció: ${text}.`,
            ],
            seed,
          ),
        });
      }
    } else if (passes) {
      lines.push({
        speaker: 'elia',
        at: 'durant',
        quiet: true,
        text: pick([`${name} no pot jugar i passa: el sac és buit.`, `El sac és buit i ${name} no té jugada: passa.`], seed),
      });
    } else {
      lines.push({
        speaker: 'elia',
        at: 'durant',
        quiet: true,
        text: pick(
          [
            `${name} no té jugada i roba.`,
            `Cap combinació per a ${name}: roba.`,
            `${name} busca i rebusca, però ha de robar.`,
            `${name} no pot baixar res: roba una fitxa.`,
            `Res a fer per a ${name}: roba.`,
            `${name} ho mira per números i per colors, però no hi ha res: al sac.`,
            `Faristol sense sortida per a ${name}: roba.`,
            `${name} no troba res a fer i roba.`,
            `Tot ben mirat, ${name} no té res: cap al sac.`,
            `Torn tranquil per a ${name}: roba.`,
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
        at: 'durant',
        text: pick(
          [
            `${name} fa la sortida amb ${meldsName(fresh)}: ${points} punts.`,
            `Sortida ${deName(name)}! ${upperFirst(meldsName(fresh))}, ${points} punts.`,
            `Ja hi és: ${name} surt amb ${meldsName(fresh)}, ${points} punts.`,
            `${name} obre el joc amb ${meldsName(fresh)}. Són ${points} punts.`,
            `Primera jugada ${deName(name)}: ${meldsName(fresh)}, ${points} punts.`,
            `${name} ja és dins: ${meldsName(fresh)}, ${points} punts.`,
            `I ara sí, sortida! ${name} baixa ${meldsName(fresh)}: ${points} punts.`,
            `${name} trenca el gel amb ${meldsName(fresh)}, ${points} punts.`,
          ],
          seed,
        ),
      });
      if (points >= 50) {
        lines.push({
          speaker: 'grau',
          text: pick(
            [
              'Una sortida de luxe!',
              'Quina manera d’entrar a la partida!',
              'Molts punts de cop: això fa por als rivals.',
              'Sortida contundent!',
              'Això és entrar per la porta gran.',
              'Una sortida d’aquestes no es veu cada dia.',
            ],
            seed,
          ),
        });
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
      const joker = jokers > 0 && how !== 'nova' ? pick([' Hi fa servir el joker.', ' I hi entra el joker.'], seed) : '';
      lines.push({
        speaker: 'elia',
        at: 'durant',
        text: pick(
          [
            `${name} baixa ${what}${tail}.${joker}`,
            `${name} juga ${what}${tail}.${joker}`,
            `Torn ${deName(name)}: ${what}${tail}.${joker}`,
            `Ara ${name} col·loca ${what}${tail}.${joker}`,
            `${name} no s’ho pensa gaire: ${what}${tail}.${joker}`,
            `${name} mou fitxa: ${what}${tail}.${joker}`,
            `Bona estona de reflexió, i ${name} baixa ${what}${tail}.${joker}`,
            `Cap a la taula: ${name} hi posa ${what}${tail}.${joker}`,
            `${name} aprofita el torn: ${what}${tail}.${joker}`,
          ],
          seed,
        ),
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
            `Ja està! ${name} no té cap fitxa més: victòria!`,
            `I ${name} tanca la partida. Guanya!`,
            `S’ha acabat! ${name} es desfà de l’última fitxa i s’endú la partida.`,
            `Faristol buit per a ${name}! Partida guanyada.`,
            `I la victòria és ${deName(name)}! Ni una fitxa a la mà.`,
          ],
          seed,
        ),
      });
    } else if (best) {
      /*
       * Jugada curta: el motor en baixava clarament més. Els jokers no compten:
       * guardar-ne un és sovint una decisió, no un descuit.
       */
      if (verdict.kind === 'curta') {
        error = true;
        mem.misses[player.id] = (mem.misses[player.id] ?? 0) + 1;
        const { text, tiles } = bestPlayText(before, best, playedIds);
        missed = tiles.map((tile) => tile.id);
        lines.push({
          speaker: 'grau',
          miss: true,
          text: isFocus
            ? pick(
                [
                  `Bé, ${name}, però en podies baixar ${best.tilesUsed} en lloc de ${played.length}: ${text}.`,
                  `${name}, hi havia més: ${text}. Eren ${best.tilesUsed} fitxes.`,
                  `Bona idea, ${name}, però es podia anar més lluny: ${text}.`,
                  `No està malament, ${name}, però ${text}.`,
                  `Vas bé, ${name}, però et quedes curt: ${text}.`,
                ],
                seed,
              )
            : pick(
            [
              `Bé, però en podia baixar ${best.tilesUsed} en lloc de ${played.length}: ${text}.`,
              `Jugada curta: ${text}. Eren ${best.tilesUsed} fitxes i n’ha baixat ${played.length}.`,
              `Correcte, però hi havia més: ${text}.`,
              `Es queda curt: ${text}. Hauria baixat ${best.tilesUsed} fitxes.`,
              `No està malament, però ${text}.`,
              `Bona, però incompleta: ${text}.`,
              `Hi havia més suc: ${text}.`,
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
            'Cap fitxa de més ni de menys: perfecte.',
            `${name} ho ha vist tot. Molt bé!`,
            'Jugada rodona: no sobra res al faristol que es pogués baixar.',
            `Aplaudiments per a ${name}: ho ha trobat tot.`,
            'Lectura perfecta de la taula.',
            ...(isFocus ? [`Així es fa, ${name}: no t’has deixat res.`] : []),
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
            ? pick(
                [
                  `Atenció: a ${name} només li queda una fitxa, ${tileName(rack[0])}.`,
                  `${name} es queda amb una sola fitxa: ${tileName(rack[0])}. És a un pas de guanyar.`,
                  `Una fitxa a la mà ${deName(name)}, ${tileName(rack[0])}. Els rivals han de córrer!`,
                  `Última fitxa per a ${name}: ${tileName(rack[0])}. Algú ho pot evitar?`,
                ],
                seed,
              )
            : pick(
                [
                  `Compte, a ${name} només li queden ${left} fitxes: ${tilesName(rack)}.`,
                  `${name} ja només té ${left} fitxes: ${tilesName(rack)}.`,
                  `La partida s’escalfa: ${left} fitxes per a ${name}, ${tilesName(rack)}.`,
                  `${name} s’acosta al final: ${left} fitxes, ${tilesName(rack)}.`,
                ],
                seed,
              ),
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
          `Ningú més ho sap, però ${name} s’amaga un joker.`,
          `Ull al faristol ${deName(name)}: hi ha un joker esperant el seu moment.`,
          `Des d’aquí ho veiem: ${name} té un joker guardat per a l’ocasió.`,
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
      // Al resum no s'han analitzat tots els torns: les errades de tothom no es poden comptar.
      text: context.summary
        ? `${listJoin(rest)}.`
        : `${listJoin(rest)}.${errors.length > 0 ? ` Errades de la partida: ${listJoin(errors)}.` : ' Ningú no s’ha deixat cap jugada. Partida neta!'}`,
    });
    if (focus) {
      const decisions = context.accuracy?.decisions ?? mem.decisions?.[focus.id] ?? 0;
      const misses = context.accuracy?.errors ?? mem.misses[focus.id] ?? 0;
      const accuracy = context.accuracy?.accuracy ?? accuracyPercent(decisions, misses);
      lines.push({
        speaker: 'grau',
        text:
          misses === 0
            ? `Precisió de ${focusName}: ${accuracy} %. Cap jugada perduda. Enhorabona!`
            : `Precisió de ${focusName}: ${accuracy} %, amb ${plural(misses, 'errada', 'errades')} en ${plural(decisions, 'torn amb jugada', 'torns amb jugada')}. ${
                accuracy >= 90 ? 'Molt bona partida.' : accuracy >= 70 ? 'Bona feina, i amb marge per millorar.' : 'Les jugades que s’han escapat són les que fan créixer.'
              }`,
      });
    }
  } else if (!error && lines.length < 2 && index - mem.lastSummary >= SUMMARY_EVERY) {
    mem.lastSummary = index;
    lines.push({ speaker: 'grau', text: summary(after, seed) });
  }

  return { comment: { lines, missed, error }, memory: mem };
}

/** Com va la partida: fitxes al sac, qui va al davant i qui encara no ha sortit. */
export function summary(state: GameState, seed = 0): string {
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
      ? pick(
          [
            `Va al davant ${leaders[0]}, amb ${plural(fewest, 'fitxa', 'fitxes')}.`,
            `Qui té menys fitxes és ${leaders[0]}: ${fewest}.`,
            `${leaders[0]} lidera, amb ${plural(fewest, 'fitxa', 'fitxes')} a la mà.`,
            `Ara mateix, ${leaders[0]} és qui va millor: ${plural(fewest, 'fitxa', 'fitxes')}.`,
            `Al capdavant hi ha ${leaders[0]}, amb ${plural(fewest, 'fitxa', 'fitxes')}.`,
          ],
          seed,
        )
      : pick(
          [
            `${listJoin(leaders)} van empatats, amb ${plural(fewest, 'fitxa', 'fitxes')}.`,
            `Empat al capdavant: ${listJoin(leaders)}, amb ${plural(fewest, 'fitxa', 'fitxes')}.`,
          ],
          seed,
        );
  const notYet =
    closed.length === 0
      ? ''
      : closed.length === 1
        ? ` ${closed[0]} encara no ha fet la sortida.`
        : ` ${listJoin(closed)} encara no han fet la sortida.`;
  return `${bag} ${lead}${notYet}`;
}
