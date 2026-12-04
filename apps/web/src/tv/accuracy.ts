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
}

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
  let until = performance.now() + budgetMs;
  for (let i = 0; i + 1 < states.length; i++) {
    const before = states[i];
    if (before.players[before.currentPlayer]?.id !== playerId) continue;
    if (performance.now() > until) {
      await new Promise((resolve) => setTimeout(resolve, 0));
      if (cancelled()) return null;
      until = performance.now() + budgetMs;
    }
    const verdict = judgeTurn(before, states[i + 1], recording.moves[i], bestFor(before));
    if (verdict.decision) decisions++;
    if (verdict.error) errors++;
  }
  if (cancelled()) return null;
  return { accuracy: accuracyPercent(decisions, errors), errors, decisions };
}

/** Si val la pena proposar de mirar la partida a la TV. */
export function suggestTv(accuracy: number | undefined): boolean {
  return accuracy !== undefined && 100 - accuracy >= TV_SUGGEST_ERROR;
}
