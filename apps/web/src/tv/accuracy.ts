import { bestFor } from './broadcast';
import { replayStates, type Recording } from './recording';
import { accuracyPercent, judgeTurn } from './judge';

export { accuracyPercent, judgeTurn } from './judge';

/**
 * La precisió d'un jugador en una partida: de les decisions que tenia
 * (torns en què el motor veia alguna jugada), quantes ha encertat, amb el
 * criteri d'en Grau a la Remigi TV (vegeu `judge.ts`).
 */

/**
 * A partir d'aquest percentatge d'error (100 − precisió) es proposa mirar la
 * partida a la Remigi TV, perquè en Grau expliqui què s'ha deixat.
 */
export const TV_SUGGEST_ERROR = 10;

export interface Accuracy {
  /** Percentatge d'encert, 0–100. */
  accuracy: number;
  errors: number;
  decisions: number;
  /** Els moments del jugador que valen un resum (vegeu `highlights.ts`). */
  moments: Moment[];
}

/**
 * Un moment destacat del jugador: el moviment `i` de la gravació, de quin
 * tipus és (`o`: jugada oblidada, `c`: jugada curta, `b`: bona jugada) i
 * quantes fitxes hi compten (les que es podien baixar de més, o les baixades
 * en una bona jugada). Curt, perquè es desa amb la gravació.
 */
export interface Moment {
  i: number;
  k: 'o' | 'c' | 'b';
  n: number;
}

/** Una bona jugada, per al resum: baixa com a mínim aquestes fitxes i tantes com el motor. */
export const GOOD_PLAY_TILES = 4;

/**
 * Calcula la precisió del jugador `playerId` en una partida gravada. Va a
 * trossos (`budgetMs`) i deixa respirar la pantalla entre tros i tros; si
 * `cancelled()` es fa cert, torna `null`. Només s'analitzen els torns del
 * jugador, que és on hi ha la feina del motor.
 */
export async function computeAccuracy(
  recording: Recording,
  playerId: string,
  { budgetMs = 12, cancelled = () => false }: { budgetMs?: number; cancelled?: () => boolean } = {},
): Promise<Accuracy | null> {
  const states = replayStates(recording);
  let decisions = 0;
  let errors = 0;
  const moments: Moment[] = [];
  let until = performance.now() + budgetMs;
  for (let i = 0; i + 1 < states.length; i++) {
    const before = states[i];
    if (before.players[before.currentPlayer]?.id !== playerId) continue;
    if (performance.now() > until) {
      await new Promise((resolve) => setTimeout(resolve, 0));
      if (cancelled()) return null;
      until = performance.now() + budgetMs;
    }
    const after = states[i + 1];
    const move = recording.moves[i];
    const best = bestFor(before);
    const verdict = judgeTurn(before, after, move, best);
    if (verdict.decision) decisions++;
    if (verdict.error) errors++;
    const played = after.board.flat().length - before.board.flat().length;
    if (best && verdict.kind) {
      moments.push({ i, k: verdict.kind === 'oblidada' ? 'o' : 'c', n: Math.max(1, best.tilesUsed - Math.max(0, played)) });
    } else if (best && move.type === 'play' && !verdict.error && played >= GOOD_PLAY_TILES && played >= best.tilesUsed) {
      moments.push({ i, k: 'b', n: played });
    }
  }
  if (cancelled()) return null;
  return { accuracy: accuracyPercent(decisions, errors), errors, decisions, moments };
}

/** Si val la pena proposar de mirar la partida a la TV. */
export function suggestTv(accuracy: number | undefined): boolean {
  return accuracy !== undefined && 100 - accuracy >= TV_SUGGEST_ERROR;
}
