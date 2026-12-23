import { saveLocal } from '../storage/progress';
import { isDayKey } from '../dia/daily';
import { createSeries, type Effort } from '../series/progress';
import type { Game } from './game';

/** La partida d’un nivell. `undos` compta els passos enrere. */
export interface Play extends Effort {
  game: Game;
}
export const series = createSeries<Play>('remisospita', play => !!play.game && typeof play.game === 'object');

export const caseKey = 'remigi:remisospita:v1';
const progressKey = 'remigi:remisospita:progres:v1';
type Result = Pick<Game, 'hints' | 'trials'>;
interface Progress {
  daily: Record<string, Result>;
  /** Casos resolts amb el dau, abans que hi hagués nivells. */
  practiceWins: number;
  lastPractice?: string;
}

const count = (n: unknown): n is number => typeof n === 'number' && Number.isSafeInteger(n) && n >= 0;

export function readCases(): Progress {
  const progress: Progress = { daily: {}, practiceWins: 0 };
  try {
    const data = JSON.parse(localStorage.getItem(progressKey) ?? 'null');
    if (count(data?.practiceWins)) progress.practiceWins = data.practiceWins;
    if (typeof data?.lastPractice === 'string') progress.lastPractice = data.lastPractice;
    for (const [day, result] of Object.entries<Partial<Result>>(data?.daily ?? {})) {
      if (isDayKey(day) && count(result?.hints) && count(result?.trials)) {
        progress.daily[day] = { hints: result.hints, trials: result.trials };
      }
    }
  } catch { /* Sense desat disponible. */ }
  return progress;
}

export function caseStarted(day: string) {
  try {
    const data = JSON.parse(localStorage.getItem(caseKey) ?? 'null');
    return data?.day === day && !!(data.game?.history?.length || data.game?.hints || data.game?.trials);
  } catch { return false; }
}

// Reobrir un cas resolt no ha de donar una segona victòria.
export function recordCase(day: string, { hints, trials }: Result) {
  const progress = readCases();
  if (progress.daily[day]) return;
  progress.daily[day] = { hints, trials };
  try { saveLocal(progressKey, progress); }
  catch { /* El joc continua encara que l’espai local s’hagi exhaurit. */ }
}
