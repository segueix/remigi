import type { GameState, Move } from '@remigi/core';
import type { Moment } from './accuracy';
import type { TvOrigin } from './archive';
import type { Line } from './commentary';
import { displayName, listJoin } from './describe';
import { pickVariant } from './variety';

/**
 * El resum d'una partida del jugador a la Remigi TV: en lloc de tota la
 * partida, només els moments que expliquen com ha anat, i entremig la taula
 * salta endavant amb una frase de l'Èlia que diu què ha passat.
 *
 * Els moments són moviments de la gravació (índex `i`: es mostra el
 * moviment que va de l'estat `i` al `i + 1`):
 * - la **sortida** del jugador;
 * - les seves **errades** (jugades oblidades i curtes), les
 *   `MAX_ERROR_MOMENTS` més grosses si n'hi ha moltes;
 * - les seves **bones jugades** més llargues (`MAX_GOOD_MOMENTS`);
 * - els moments **decisius dels rivals**: quan es queden amb dues fitxes o
 *   menys per primer cop;
 * - el **final** de la partida.
 *
 * Tot és pur i determinista: es prova sense navegador.
 */

/** Errades que entren al resum, com a molt (les que deixaven més fitxes). */
export const MAX_ERROR_MOMENTS = 8;
/** Bones jugades que entren al resum, com a molt (les més llargues). */
export const MAX_GOOD_MOMENTS = 3;
/** Un rival amb tantes fitxes o menys és un moment decisiu. */
export const DANGER_TILES = 2;

export interface Highlights {
  /** Moviments que es mostren, en ordre. */
  indexes: number[];
  /** Errades del jugador que es mostren (amb la pausa «Ho veus?»). */
  errors: Set<number>;
  /** Errades del jugador que no hi caben (n'hi havia més de `MAX_ERROR_MOMENTS`). */
  hiddenErrors: number;
}

/** Tria els moments del resum. `states` són els estats de la partida (`replayStates`). */
export function selectHighlights(states: readonly GameState[], focusId: string, moments: readonly Moment[]): Highlights {
  const last = states.length - 2;
  const picked = new Set<number>();
  if (last < 0) return { indexes: [], errors: new Set(), hiddenErrors: 0 };

  const errorMoments = moments.filter((moment) => moment.k !== 'b' && moment.i <= last);
  const shownErrors = [...errorMoments]
    .sort((a, b) => b.n - a.n || a.i - b.i)
    .slice(0, MAX_ERROR_MOMENTS)
    .map((moment) => moment.i);
  for (const i of shownErrors) picked.add(i);
  const good = moments
    .filter((moment) => moment.k === 'b' && moment.i <= last)
    .sort((a, b) => b.n - a.n || a.i - b.i)
    .slice(0, MAX_GOOD_MOMENTS);
  for (const moment of good) picked.add(moment.i);

  const lowest = new Map<string, number>();
  for (let i = 0; i <= last; i++) {
    const before = states[i];
    const after = states[i + 1];
    const mover = before.players[before.currentPlayer];
    // La sortida del jugador.
    if (mover.id === focusId && !mover.hasOpened && after.players[before.currentPlayer].hasOpened) picked.add(i);
    // Un rival que es queda amb molt poques fitxes (cada cop que en té menys que mai).
    if (mover.id !== focusId && after.status === 'playing') {
      const left = after.players[before.currentPlayer].rack.length;
      if (left <= DANGER_TILES && left < (lowest.get(mover.id) ?? Infinity)) {
        lowest.set(mover.id, left);
        picked.add(i);
      }
    }
  }
  picked.add(last);
  return {
    indexes: [...picked].sort((a, b) => a - b),
    errors: new Set(shownErrors),
    hiddenErrors: errorMoments.length - shownErrors.length,
  };
}

function times(n: number): string {
  return n === 1 ? 'una vegada' : n === 2 ? 'dues vegades' : `${n} vegades`;
}

/**
 * La frase de l'Èlia per als moviments que se salten (de `from` a `to`, sense
 * incloure `to`): qui ha baixat quantes fitxes i qui ha robat o passat.
 * `null` si no se'n salta cap.
 */
export function skipLine(states: readonly GameState[], moves: readonly Move[], from: number, to: number): Line | null {
  if (to <= from) return null;
  const tally = new Map<string, { name: string; tiles: number; draws: number; passes: number }>();
  for (let i = from; i < to && i + 1 < states.length; i++) {
    const before = states[i];
    const after = states[i + 1];
    const player = before.players[before.currentPlayer];
    const entry = tally.get(player.id) ?? { name: displayName(player.name), tiles: 0, draws: 0, passes: 0 };
    if (moves[i]?.type === 'play') entry.tiles += after.board.flat().length - before.board.flat().length;
    else if (before.bag.length === 0) entry.passes++;
    else entry.draws++;
    tally.set(player.id, entry);
  }
  const parts = [...tally.values()].map(({ name, tiles, draws, passes }) => {
    const acts: string[] = [];
    if (tiles > 0) acts.push(`baixa ${tiles === 1 ? 'una fitxa' : `${tiles} fitxes`}`);
    if (draws > 0) acts.push(`roba ${times(draws)}`);
    if (passes > 0) acts.push(`passa ${times(passes)}`);
    return `${name} ${listJoin(acts)}`;
  });
  const count = to - from;
  const opening = pickVariant(
    [
      count === 1 ? 'Passem un torn endavant' : `Passem ${count} torns endavant`,
      count === 1 ? 'Avancem un torn' : `Avancem ${count} torns`,
      count === 1 ? 'Fem un petit salt, d’un torn' : `Fem un salt de ${count} torns`,
      count === 1 ? 'Saltem un torn' : `Ens saltem ${count} torns`,
      count === 1 ? 'Un torn més tard' : `${count} torns més tard`,
      count === 1 ? 'Correm un torn' : `Correm ${count} torns`,
      count === 1 ? 'Anem al torn següent' : `Fem via: ${count} torns`,
      count === 1 ? 'Seguim, un torn endavant' : `Seguim, ${count} torns endavant`,
    ],
    from,
  );
  return { speaker: 'elia', at: 'abans', text: `${opening}: ${listJoin(parts)}.` };
}

const ORIGIN_PHRASES: Record<TvOrigin, string> = {
  lliure: 'la partida lliure',
  repte: 'la partida del repte',
  lliga: 'la jornada de la lliga',
  dia: 'la partida del dia',
  directe: 'la partida',
};

/** La presentació del resum: de qui és la partida, contra qui, i què veurem. */
export function summaryIntro(
  start: GameState,
  focusId: string,
  origin: TvOrigin,
  accuracy: { accuracy: number; errors: number },
  highlights: Highlights,
): Line[] {
  const focus = start.players.find((player) => player.id === focusId);
  const name = displayName(focus?.name ?? '');
  const rivals = start.players.filter((player) => player.id !== focusId).map((player) => displayName(player.name));
  const shown = highlights.errors.size;
  const welcome = [
    `Benvinguts al resum de la Remigi TV! Repassem ${ORIGIN_PHRASES[origin]} de ${name}, contra ${listJoin(rivals)}: només els moments que expliquen la partida.`,
    `Hola i benvinguts a la Remigi TV! Avui, el resum de ${ORIGIN_PHRASES[origin]} de ${name}, contra ${listJoin(rivals)}. Anem directes als moments clau.`,
    `Comença el resum de la Remigi TV: ${ORIGIN_PHRASES[origin]} de ${name}, amb ${listJoin(rivals)} a la taula. Només el que val la pena veure.`,
    `Benvinguts a la Remigi TV! Avui, en resum, ${ORIGIN_PHRASES[origin]} de ${name}, contra ${listJoin(rivals)}. Sense torns de farciment.`,
    `Aquí la Remigi TV, amb el resum de ${ORIGIN_PHRASES[origin]} de ${name}. Rivals: ${listJoin(rivals)}. Anem al gra.`,
    `Hola de nou! Repassem ${ORIGIN_PHRASES[origin]} de ${name}, contra ${listJoin(rivals)}, i ens aturem on hi ha alguna cosa a dir.`,
    `Tenim resum: ${ORIGIN_PHRASES[origin]} de ${name}, amb ${listJoin(rivals)}. Els moments clau, un darrere l’altre.`,
  ];
  const lines: Line[] = [{ speaker: 'elia', at: 'abans', text: pickVariant(welcome, start.seed) }];
  lines.push({
    speaker: 'grau',
    at: 'abans',
    text:
      accuracy.errors === 0
        ? `Precisió del ${accuracy.accuracy} %, ${name}: cap jugada perduda. Veurem les millors jugades i com s’ha decidit.`
        : `Precisió del ${accuracy.accuracy} %, ${name}. Veurem ${shown === 1 ? 'la jugada que se t’ha escapat' : `${shown} jugades que se t’han escapat`}${
            highlights.hiddenErrors > 0 ? `, les més grosses de ${accuracy.errors}` : ''
          }. Abans de cada una, t’aturarem perquè la busquis: ho veuràs?`,
  });
  return lines;
}

/** Segons per buscar la jugada abans que la TV l'ensenyi (resolent-la a poc a poc). */
export const CHALLENGE_SECONDS = 30;

/**
 * La pregunta d'en Grau abans d'una jugada que se t'ha escapat. `seed` (el
 * moviment) tria la manera de dir-ho, perquè no sigui sempre igual.
 */
export function challengeLine(name: string, seed = 0): Line {
  const texts = [
    `Atenció, ${name}: aquí hi havia una jugada millor. Ho veus? Mou les fitxes: tens ${CHALLENGE_SECONDS} segons.`,
    `Atura’t, ${name}! En aquest torn es podia fer més. La trobes? ${CHALLENGE_SECONDS} segons.`,
    `${name}, mira bé el faristol i la taula: hi ha una jugada amagada. Tens ${CHALLENGE_SECONDS} segons.`,
    `Ara et toca a tu, ${name}: aquí hi havia una jugada millor. A veure si la veus en ${CHALLENGE_SECONDS} segons.`,
    `Pausa, ${name}! Aquí es podia jugar millor. Ho veus? ${CHALLENGE_SECONDS} segons.`,
    `${name}, repte ràpid: en aquest torn hi havia una jugada millor. Tens ${CHALLENGE_SECONDS} segons per trobar-la.`,
    `Alto aquí, ${name}. Hi ha una jugada que se t’ha escapat: la veus? Tens ${CHALLENGE_SECONDS} segons.`,
  ];
  return { speaker: 'grau', at: 'abans', text: pickVariant(texts, seed) };
}

/** En Grau, quan l'espectador ha trobat la jugada del «Ho veus?». */
export function challengeSolvedLine(seed = 0): Line {
  const texts = [
    'Molt bé! L’has trobada: aquesta era la jugada.',
    'Exacte! Ho has vist: aquesta era la jugada que hi havia.',
    'Bravo! Jugada trobada a temps.',
    'Ben vist! Aquesta era la jugada.',
    'Així es fa: jugada trobada.',
    'Molt bé! Ara sí que l’has vista.',
  ];
  return { speaker: 'grau', at: 'abans', text: pickVariant(texts, seed) };
}

/**
 * En Grau explica la solució del «Ho veus?» mentre la taula la fa, fitxa a
 * fitxa. `text` és el de `solutionText` («podia baixar…»).
 */
export function solutionLine(name: string, text: string, seed = 0): Line {
  const texts = [
    `Mira-ho bé: ${name} ${text}.`,
    `La solució: ${name} ${text}.`,
    `Era aquesta: ${name} ${text}. Fixa’t com es mouen les fitxes.`,
    `Ho veiem a poc a poc: ${name} ${text}.`,
    `Aquí la tens: ${name} ${text}.`,
  ];
  return { speaker: 'grau', at: 'abans', text: pickVariant(texts, seed) };
}

/**
 * Totes les frases del resum, en l'ordre en què es diran: la presentació, i
 * per a cada moment el salt de l'Èlia, la pregunta «Ho veus?» si és una
 * errada, i els comentaris del moviment (`commentsOf`). Serveix per preparar
 * totes les veus abans de començar, perquè després sonin seguides.
 */
export function summaryScript(
  states: readonly GameState[],
  moves: readonly Move[],
  intro: readonly Line[],
  highlights: Highlights,
  commentsOf: (index: number) => readonly Line[],
  /** Si en aquell moment hi ha un jeroglífic, el seu anunci (substitueix el «Ho veus?»). */
  offerOf: (index: number) => Line | null = () => null,
  /** L'explicació de la solució del «Ho veus?» (si n'hi ha). */
  solutionOf: (index: number) => Line | null = () => null,
  /** Errades que repeteixen la peça d'una d'anterior: no es tornen a preguntar. */
  repeated: (index: number) => boolean = () => false,
): Line[] {
  const script: Line[] = [...intro];
  let position = 0;
  for (const index of highlights.indexes) {
    const jump = skipLine(states, moves, position, index);
    if (jump) script.push(jump);
    if (highlights.errors.has(index) && !repeated(index)) {
      const before = states[index];
      const offer = offerOf(index);
      script.push(offer ?? challengeLine(displayName(before.players[before.currentPlayer].name), index));
      const solution = offer ? null : solutionOf(index);
      if (solution) script.push(solution);
    }
    script.push(...commentsOf(index));
    position = index + 1;
  }
  return script.filter((line) => !line.quiet);
}
