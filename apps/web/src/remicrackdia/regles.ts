/**
 * Els paràmetres del RemiCrack del dia, junts per ajustar-los fàcilment. Les
 * regles completes i el perquè de cada valor: `docs/REMICRACK-DIA.md`.
 *
 * Canviar qualsevol valor que afecti el tauler, les reposicions o la
 * puntuació obliga a pujar `RULES_VERSION`: la versió entra a la llavor del
 * dia i a l'historial, i les partides desades amb una altra versió no es
 * barregen amb les noves.
 */
import type { TileColor } from '@remigi/core';
import type { Family } from '../remicrack/nivells';

/** La versió de les regles: entra a la llavor del tauler de cada dia. */
export const RULES_VERSION = 'rcd-2';

/** El tauler: 8 × 8, i dins seu la forma del dia. */
export const BOARD = 8;

/** Els números de les fitxes: de l'1 al 3. */
export const NUMBERS = 3;

/** Els quatre colors del Remigi, en l'ordre en què es reparteixen. */
export const COLORS: readonly TileColor[] = ['red', 'blue', 'orange', 'black'];

/** Les set formes grans del RemiCrack (52 a 64 caselles actives), en l'ordre base de la rotació. */
export const SHAPES: readonly Family[] = ['quadrat', 'octagon', 'cercle', 'copa', 'arc', 'pont', 'rellotge'];

/** Moviments: 12 d'inicials i el +3 de tothom, ja sumats des del principi. */
export const MOVES = { base: 12, extra: 3 } as const;
export const TOTAL_MOVES = MOVES.base + MOVES.extra;
/** Quan en queden tants, l'avís discret «Últimes 3 jugades». */
export const LAST_MOVES = 3;

/**
 * Els comodins del Remigi: 2 en començar, 1 de reserva cada 48 fitxes de
 * reposició que entren de debò al tauler, com a molt 2 alhora al tauler i
 * 1 de pendent (sense acumular-ne).
 */
export const JOKERS = { start: 2, every: 48, max: 2, pending: 1 } as const;

/** Les ajudes del dia, iguals per a tothom. */
export const HELPS = { canvi: 1, lliure: 3, cadenes: 1 } as const;
export type HelpId = keyof typeof HELPS;

/** «Cadenes ×2»: durant les 4 jugades vàlides següents, els punts de les cascades es dupliquen. */
export const CHAIN_BOOST = { moves: 4, factor: 2 } as const;

/** Punts: el comodí en val 2; cada quartet diferent, 20 més; cada línia a partir de la segona, 10 més. */
export const POINTS = { joker: 2, quartet: 20, extraLine: 10 } as const;

/** El tauler inicial: almenys 8 jugades vàlides i 2 dobles. */
export const START_BOARD = { moves: 8, doubles: 2 } as const;

/** Intents del generador abans de quedar-se amb el millor tauler trobat. */
export const GENERATOR_TRIES = 400;
