import { detectMissedChances, type MissedChance, type PuzzleOutcome } from '../game/missedChances';
import { movePlan, type BroadcastStep } from './broadcast';
import type { Line } from './commentary';

/**
 * Els jeroglífics de la Remigi TV. Durant una repetició, quan un jugador està
 * a punt de robar havent-hi un jeroglífic (una jugada de 2 fitxes o més, totes
 * interrelacionades: `detectMissedChances`), la TV s'atura, en Grau ho anuncia
 * i al mig de la pantalla es pregunta a l'espectador si el vol fer. Si no, la
 * retransmissió continua; si sí, el fa amb la pantalla de sempre
 * (`QuizScreen`) i en Grau diu si l'ha resolt o no.
 */

/** Temps per decidir-se: passat aquest temps, la TV continua sola (com si fos que no). */
export const OFFER_SECONDS = 20;

/**
 * A la partida sencera, moviments mínims entre jeroglífic i jeroglífic. La TV
 * prefereix oferir jeroglífics (amb estrelles) que no pas aturar-se a mirar,
 * així que l'espai és curt: només evita dos jeroglífics al mateix torn de taula.
 */
export const JEROGLIFIC_GAP = 2;

/**
 * El jeroglífic d'un moviment: si és un robar (o passar) havent-hi jugada, el
 * trencaclosques més gran que es podia fer amb aquell faristol. Null si el
 * moviment no és una jugada oblidada o si el que s'oblidava no fa jeroglífic
 * (una sola fitxa).
 */
export function puzzleOf(step: BroadcastStep): MissedChance | null {
  if (step.move.type === 'play' || !step.comment.error) return null;
  const puzzles = detectMissedChances(step.before, step.before.currentPlayer);
  if (puzzles.length === 0) return null;
  return puzzles.reduce((best, puzzle) => (puzzle.tilesUsed > best.tilesUsed ? puzzle : best));
}

/**
 * Al resum, una errada es pregunta amb el «Ho veus?» només si és petita: com
 * a molt aquestes fitxes del faristol…
 */
export const CHALLENGE_MAX_TILES = 2;
/** …i sense grans canvis a la taula: com a molt aquestes fitxes de la taula recol·locades. */
export const CHALLENGE_MAX_MOVED = 2;

/**
 * Com es pregunta una errada al resum: `repte` («Ho veus?», jugada petita) o
 * `jeroglific` (més de 2 fitxes del faristol o grans canvis a la taula). Null
 * si el moviment no és una errada amb la jugada calculada.
 */
export function errorKind(step: BroadcastStep): 'repte' | 'jeroglific' | null {
  if (!step.comment.error || !step.solution) return null;
  const plan = movePlan(step.before.board, step.solution.board);
  return plan.fresh.size <= CHALLENGE_MAX_TILES && plan.relocated.size <= CHALLENGE_MAX_MOVED ? 'repte' : 'jeroglific';
}

/**
 * La peça (o peces) del faristol que s'han deixat en una errada: si torna a
 * sortir la mateixa en un torn posterior, és el mateix problema i no es torna
 * a preguntar ni a comentar.
 */
export function missedTilesKey(step: BroadcastStep): string | null {
  if (!step.comment.error) return null;
  // Només les que s'han deixat (en una jugada curta, no les que sí s'han baixat).
  return [...step.comment.missed].sort().join('|') || null;
}

/** L'errada com a jeroglífic sencer (la jugada del motor), quan no en surt cap de `puzzleOf`. */
export function missFromStep(step: BroadcastStep, turn: number): MissedChance | null {
  if (!step.solution) return null;
  const player = step.before.players[step.before.currentPlayer];
  const fresh = movePlan(step.before.board, step.solution.board).fresh;
  if (fresh.size === 0) return null;
  return {
    turn,
    board: step.before.board,
    rack: player.rack,
    hasOpened: player.hasOpened,
    solution: step.solution.board,
    tilesUsed: fresh.size,
  };
}

function pick(texts: readonly string[], seed: number): string {
  return texts[Math.abs(seed) % texts.length];
}

/**
 * L'anunci d'en Grau. `yours`: el jugador és l'espectador (la partida és
 * seva), i se li parla de tu a tu.
 */
export function offerLine(name: string, tiles: number, yours: boolean, seed = 0): Line {
  const texts = yours
    ? [
        `Jeroglífic, ${name}! Aquí vas robar, però amb aquest faristol hi havia una jugada de ${tiles} fitxes. El vols resoldre?`,
        `Atura’t, ${name}: en aquest torn hi ha un jeroglífic de ${tiles} fitxes. Te’l vols jugar?`,
        `${name}, aquí se t’escapava un jeroglífic: ${tiles} fitxes per baixar. Vols provar de trobar-lo?`,
      ]
    : [
        `Atenció, jeroglífic! ${name} està a punt de robar, però amb aquest faristol es poden baixar ${tiles} fitxes. El vols resoldre tu?`,
        `Aturem la partida: ${name} no ho ha vist, però aquí hi ha un jeroglífic de ${tiles} fitxes. T’hi atreveixes?`,
        `Jeroglífic a la vista! ${name} robarà, i tenia ${tiles} fitxes per baixar. El vols fer?`,
      ];
  return { speaker: 'grau', at: 'abans', text: pick(texts, seed) };
}

/** L'Èlia, quan l'espectador diu que no (o no diu res): seguim. */
export function declineLine(seed = 0): Line {
  const texts = ['D’acord, seguim amb la partida.', 'Cap problema: continuem.', 'Doncs endavant, seguim mirant.'];
  return { speaker: 'elia', at: 'abans', text: pick(texts, seed) };
}

/** El veredicte d'en Grau després del jeroglífic: si l'ha fet bé o no. */
export function verdictLine(outcome: PuzzleOutcome, tiles: number, seed = 0): Line {
  const texts: Record<PuzzleOutcome, readonly string[]> = {
    resolt: [
      `Molt bé! Jeroglífic resolt: les ${tiles} fitxes a la taula. Ho has fet correctament.`,
      `Perfecte, ho has fet correctament! Has trobat la jugada de ${tiles} fitxes.`,
      `Bravo! Correcte: aquest jeroglífic ja és teu.`,
    ],
    curt: [
      `Gairebé! La jugada era vàlida, però no del tot correcta: se’n podien baixar ${tiles} fitxes.`,
      `No del tot: has fet una jugada bona, però en quedaven fitxes per baixar. La millor en baixava ${tiles}.`,
    ],
    ensenyat: [
      `Aquesta vegada no l’has resolt. La jugada baixava ${tiles} fitxes: ara ja la tens vista.`,
      `No l’has trobat, però ja has vist la solució de ${tiles} fitxes. La pròxima serà teva.`,
    ],
    abandonat: [
      `L’has deixat a mitges, així que no l’has resolt. Seguim!`,
      `Sense acabar no compta: aquest jeroglífic no l’has resolt. Continuem.`,
    ],
  };
  return { speaker: 'grau', at: 'abans', text: pick(texts[outcome], seed) };
}

/**
 * Les estrelles del jeroglífic, en boca d'en Grau, just després del
 * veredicte: 3 sense pistes, 2 amb una, 1 amb les dues; si no s'ha resolt, cap.
 */
export function starsLine(earned: number, seed = 0): Line {
  const texts: Record<number, readonly string[]> = {
    3: [
      'Tres estrelles: jeroglífic perfecte, sense cap pista!',
      'Sense pistes i a la primera: tres estrelles per a tu.',
      'Perfecte! Tres estrelles més al teu compte.',
    ],
    2: [
      'Amb una pista: dues estrelles.',
      'Has necessitat una pista, així que són dues estrelles. Molt bé igualment!',
    ],
    1: [
      'Amb les dues pistes, una estrella. La pròxima, prova-ho sense!',
      'Una estrella: amb les pistes ho has tret. Sense pistes en valdria tres.',
    ],
    0: [
      'Aquesta vegada, cap estrella.',
      'Sense resoldre-ho no hi ha estrelles. A la pròxima!',
    ],
  };
  const n = Math.min(Math.max(earned, 0), 3);
  return { speaker: 'grau', at: 'abans', text: pick(texts[n], seed) };
}

/** En Grau celebra un rècord nou de jeroglífics perfectes seguits. */
export function recordLine(streak: number, seed = 0): Line {
  const texts = [
    `Rècord! Ja portes ${streak} jeroglífics perfectes seguits: és la teva millor ratxa!`,
    `Atenció, que això és un rècord: ${streak} jeroglífics perfectes un rere l’altre. Mai n’havies fet tants!`,
    `Nou rècord personal: ${streak} perfectes seguits! Queda apuntat al teu perfil.`,
  ];
  return { speaker: 'grau', at: 'abans', text: pick(texts, seed) };
}

/** L'Èlia anuncia una insígnia nova (5, 10 o 25 jeroglífics perfectes). */
export function badgeLine(count: number, seed = 0): Line {
  const texts = [
    `I amb aquest, ${count} jeroglífics perfectes: insígnia nova!`,
    `Felicitats! Has arribat als ${count} jeroglífics perfectes i guanyes una insígnia.`,
  ];
  return { speaker: 'elia', at: 'abans', text: pick(texts, seed) };
}
