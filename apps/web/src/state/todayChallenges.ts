import { loadStore as loadCodi } from '../remicodi/desat';
import { loadStore as loadColles, touched } from '../remicolles/diari';
import { loadStore as loadPonts } from '../remiponts/desat';
import { loadStore as loadCrack } from '../remicrackdia/desat';
import { caseStarted, readCases } from '../remisospita/progress';
import { circuitStore, LEVELS, type CircuitId } from '../series/store';
import { dailySummary, formatTime } from '../remidoku/diari';
import { loadStore as loadFour } from '../remiquatre/desat';
import { loadStore as loadGlyph } from '../remiglific/desat';

export type ChallengeStatus = 'pending' | 'started' | 'done';

export function statusOf(done: boolean, started: boolean): ChallengeStatus {
  return done ? 'done' : started ? 'started' : 'pending';
}

/** Fins on s’ha arribat al mapa d’un joc. Si també té repte del dia i ja s’ha fet, `result` és el resultat. */
function mapStatus(id: CircuitId, result?: string, dailyStarted = false) {
  const { reached, started } = circuitStore(id).readProgress();
  return {
    status: statusOf(reached === LEVELS && !started && !dailyStarted, started || reached > 0 || !!result || dailyStarted),
    detail: result ? 'Avui · ' + result : reached ? reached + ' de ' + LEVELS + ' nivells' : undefined,
  };
}

/** Dels reptes d’Avui, només la partida oficial del dia. Dels altres jocs, el repte del dia fet o el mapa. */
export function readChallenges(today: string) {
  const doku = dailySummary(today);
  const four = loadFour(today);
  const glyph = loadGlyph(today);
  const colles = loadColles(today);
  const crack = loadCrack(today);
  const codes = loadCodi(today);
  const bridges = loadPonts(today);
  const d = colles.daily[today];
  const c = four.daily[today];
  const g = glyph.results[today];
  const score = crack.daily[today]?.score;
  const code = codes.daily[today];
  const p = bridges.daily[today];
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
    colles: {
      status: statusOf(!!d, touched(colles.play)),
      detail: d ? formatTime(d.seconds) + (d.hints === 0 ? ' · Sense pistes' : d.hints === 1 ? ' · 1 pista' : ' · ' + d.hints + ' pistes') : undefined,
    },
    plec: mapStatus('remiplec'),
    hort: mapStatus('remihort'),
    moll: mapStatus('remimoll'),
    eruga: mapStatus('remieruga'),
    truita: mapStatus('remitruita'),
    sardana: mapStatus('remisardana'),
    pinya: mapStatus('remipinya'),
    vent: mapStatus('remivent'),
    crack: mapStatus('remicrackdia', score === undefined ? undefined : score.toLocaleString('ca-ES') + ' punts', !!crack.play),
    codi: mapStatus('remicodi', code && (code.solved ? code.tries === 1 ? '1 intent' : code.tries + ' intents' : 'Codi no resolt'), !!codes.play?.started),
    sospita: mapStatus('remisospita', readCases().daily[today] && 'Cas resolt', caseStarted(today)),
    salts: mapStatus('remisalts'),
    ponts: mapStatus('remiponts', p && p.moves + ' moviments', !!bridges.play?.moves),
    piles: mapStatus('remipiles'),
    stairs: mapStatus('remigraons'),
    togans: mapStatus('togans'),
  };
}

/** En cas d'empat es manté l'ordre dels bàners de final de partida. */
export function dailyPlan<T extends { status: ChallengeStatus }>(games: T[]) {
  return {
    completed: games.filter(game => game.status === 'done').length,
    next: games.find(game => game.status === 'started') ?? games.find(game => game.status === 'pending'),
  };
}
