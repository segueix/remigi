import { detectMissedChances, type MissedChance, type PuzzleOutcome } from '../game/missedChances';
import type { BroadcastStep } from './broadcast';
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
 * A la partida sencera, moviments mínims entre jeroglífic i jeroglífic: els
 * bots de nivell baix se'n deixen molts, i la retransmissió no s'ha de
 * convertir en un examen.
 */
export const JEROGLIFIC_GAP = 6;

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
