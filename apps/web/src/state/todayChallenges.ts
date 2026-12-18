import { dailySummary } from '../remidoku/diari';
import { loadStore as loadCode } from '../remicodi/desat';
import { loadStore as loadGlyph } from '../remiglific/desat';
import { loadStore as loadCrack } from '../remicrackdia/desat';

export type ChallengeStatus = 'pending' | 'started' | 'done';

export function statusOf(done: boolean, started: boolean): ChallengeStatus {
  return done ? 'done' : started ? 'started' : 'pending';
}

/** Només la partida oficial del dia. L'arxiu, el dau i els entrenaments van a part. */
export function readChallenges(today: string) {
  const doku = dailySummary(today);
  const code = loadCode(today);
  const glyph = loadGlyph(today);
  const crack = loadCrack(today);
  const c = code.daily[today];
  const g = glyph.results[today];
  const r = crack.daily[today];
  return {
    doku: {
      status: statusOf(!!doku.result, doku.inProgress !== null),
      summary: doku,
    },
    codi: {
      status: statusOf(!!c, !!code.play?.started),
      detail: c ? (c.solved ? (c.tries === 1 ? '1 intent' : c.tries + ' intents') : 'Sense resoldre') : undefined,
    },
    glific: {
      status: statusOf(!!g, !!glyph.plays[today]),
      detail: g ? (g.hints === 0 ? 'Sense pistes' : g.hints === 1 ? '1 pista' : g.hints + ' pistes') : undefined,
    },
    crack: {
      status: statusOf(!!r, !!crack.play),
      detail: r ? r.score.toLocaleString('ca-ES') + ' punts' : undefined,
    },
  };
}

/** En cas d'empat es manté l'ordre dels bàners de final de partida. */
export function dailyPlan<T extends { status: ChallengeStatus }>(games: T[]) {
  return {
    completed: games.filter(game => game.status === 'done').length,
    next: games.find(game => game.status === 'started') ?? games.find(game => game.status === 'pending'),
  };
}
