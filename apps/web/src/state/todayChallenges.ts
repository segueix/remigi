import { loadStore as loadCodi } from '../remicodi/desat';
import { readProgress as readStairs, LEVELS, type Progress as PathProgress } from '../remigraons/progress';
import { readProgress as readTogans, LEVELS as TOGANS_LEVELS } from '../togans/progress';
import { readProgress as readJumps, LEVELS as JUMP_LEVELS } from '../remisalts/progress';
import { loadStore as loadColles, touched } from '../remicolles/diari';
import { readProgress as readPiles, LEVELS as PILES_LEVELS } from '../remipiles/progress';
import { readProgress as readWinds, LEVELS as WIND_LEVELS } from '../remivent/progress';
import { readProgress as readPinya, LEVELS as PINYA_LEVELS } from '../remipinya/progress';
import { caseStarted, readCases } from '../remisospita/progress';
import { dailySummary, formatTime } from '../remidoku/diari';
import { loadStore as loadPonts } from '../remiponts/desat';
import { loadStore as loadFour } from '../remiquatre/desat';
import { loadStore as loadGlyph } from '../remiglific/desat';
import { loadStore as loadCrack } from '../remicrackdia/desat';

export type ChallengeStatus = 'pending' | 'started' | 'done';

export function statusOf(done: boolean, started: boolean): ChallengeStatus {
  return done ? 'done' : started ? 'started' : 'pending';
}

function pathStatus({ best, started }: PathProgress, levels: number) {
  const completed = Object.keys(best).length;
  return {
    status: statusOf(completed === levels && !started, started || completed > 0),
    detail: completed ? completed + ' de ' + levels + ' resolts' : undefined,
  };
}

/** Només la partida oficial del dia. L'arxiu i els nivells van a part. */
export function readChallenges(today: string) {
  const doku = dailySummary(today);
  const four = loadFour(today);
  const glyph = loadGlyph(today);
  const crack = loadCrack(today);
  const codes = loadCodi(today);
  const code = codes.daily[today];
  const solved = readCases().daily[today];
  const bridges = loadPonts(today);
  const colles = loadColles(today);
  const d = colles.daily[today];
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
    colles: {
      status: statusOf(!!d, touched(colles.play)),
      detail: d ? formatTime(d.seconds) + (d.hints === 0 ? ' · Sense pistes' : d.hints === 1 ? ' · 1 pista' : ' · ' + d.hints + ' pistes') : undefined,
    },
    codi: {
      status: statusOf(!!code, !!codes.play?.started),
      detail: code ? code.solved ? code.tries === 1 ? '1 intent' : code.tries + ' intents' : 'Codi no resolt' : undefined,
    },
    stairs: pathStatus(readStairs(), LEVELS),
    togans: pathStatus(readTogans(), TOGANS_LEVELS),
    salts: pathStatus(readJumps(), JUMP_LEVELS),
    piles: pathStatus(readPiles(), PILES_LEVELS),
    vent: pathStatus(readWinds(), WIND_LEVELS),
    pinya: pathStatus(readPinya(), PINYA_LEVELS),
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
