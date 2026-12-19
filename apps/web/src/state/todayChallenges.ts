import { loadStore as loadCodi } from '../remicodi/desat';
import { readProgress as readStairs, LEVELS } from '../remigraons/progress';
import { caseStarted, readCases } from '../remisospita/progress';
import { dailySummary } from '../remidoku/diari';
import { loadStore as loadPonts } from '../remiponts/desat';
import { loadStore as loadFour } from '../remiquatre/desat';
import { loadStore as loadGlyph } from '../remiglific/desat';
import { loadStore as loadCrack } from '../remicrackdia/desat';

export type ChallengeStatus = 'pending' | 'started' | 'done';

export function statusOf(done: boolean, started: boolean): ChallengeStatus {
  return done ? 'done' : started ? 'started' : 'pending';
}

/** Només la partida oficial del dia. L'arxiu, el dau i els entrenaments van a part. */
export function readChallenges(today: string) {
  const doku = dailySummary(today);
  const four = loadFour(today);
  const glyph = loadGlyph(today);
  const crack = loadCrack(today);
  const codes = loadCodi(today);
  const code = codes.daily[today];
  const stairs = readStairs();
  const completed = Object.keys(stairs.best).length;
  const solved = readCases().daily[today];
  const bridges = loadPonts(today);
  const p = bridges.daily[today];
  const c = four.daily[today];
  const g = glyph.results[today];
  const r = crack.daily[today];
  return {
    doku: {
      status: statusOf(!!doku.result, doku.inProgress !== null),
      summary: doku,
    },
    quatre: {
      status: statusOf(!!c, !!four.play?.moves),
      detail: c ? c.moves + ' moviments' : undefined,
    },
    glific: {
      status: statusOf(!!g, !!glyph.plays[today]),
      detail: g ? (g.hints === 0 ? 'Sense pistes' : g.hints === 1 ? '1 pista' : g.hints + ' pistes') : undefined,
    },
    ponts: {
      status: statusOf(!!p, !!bridges.play?.moves),
      detail: p ? p.moves + ' moviments' : undefined,
    },
    codi: {
      status: statusOf(!!code, !!codes.play?.started),
      detail: code ? code.solved ? code.tries === 1 ? '1 intent' : code.tries + ' intents' : 'Codi no resolt' : undefined,
    },
    stairs: {
      status: statusOf(completed === LEVELS && !stairs.started, stairs.started || completed > 0),
      detail: completed ? completed + ' de ' + LEVELS + ' resolts' : undefined,
    },
    sospita: {
      status: statusOf(!!solved, caseStarted(today)),
      detail: solved ? 'Cas resolt' : undefined,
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
