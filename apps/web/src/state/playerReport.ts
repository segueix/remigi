import type { PlayerProfile } from '@remigi/core';
import { currentStreak, bestStreak, type DailyState } from '../dia/daily';
import { loadStore as loadDoku, scoreFor, streaks, formatTime } from '../remidoku/diari';
import { launchDay } from '../remiponts/game';
import { launchDay as collesDay, loadStore as loadDailyColles } from '../remicolles/diari';
import { loadStore as loadPonts } from '../remiponts/desat';
import { loadStore as loadFour } from '../remiquatre/desat';
import { loadStore as loadGlyph } from '../remiglific/desat';
import { loadStore as loadCodi, dailyStats as codeStats } from '../remicodi/desat';
import { readProgress as readStairs, LEVELS, type Progress as PathProgress } from '../remigraons/progress';
import { readProgress as readTogans, readAdvanced, LEVELS as TOGANS_LEVELS } from '../togans/progress';
import { ORIGINALS } from '../togans/catalog';
import { levelGames } from '../series/levelGames';
import { LEVELS as DAILY_LEVELS } from '../series/progress';
import { readProgress as readJumps, LEVELS as JUMP_LEVELS } from '../remisalts/progress';
import { readProgress as readColles, LEVELS as COLLES_LEVELS } from '../remicolles/progress';
import { readProgress as readPiles, LEVELS as PILES_LEVELS } from '../remipiles/progress';
import { readProgress as readWinds, LEVELS as WIND_LEVELS } from '../remivent/progress';
import { readProgress as readPinya, LEVELS as PINYA_LEVELS } from '../remipinya/progress';
import { readCases } from '../remisospita/progress';
import { loadStore as loadCrack } from '../remicrackdia/desat';
import { readProgress, readStars, readMarks, formatPlayTime, readAlbum, readOpenedChests } from '../remicrack/desat';
import { readRecord } from '../tretigis/record';
import { rankOf, type LeagueState } from '../lliga/league';
import { challengeTotal, type ChallengeState } from '../repte/challenge';
import type { StarState } from '../tv/stars';
import { ordinal, signed } from '../ui/format';
import { dailyActivity, dayStreak, medalProgress, type Goal } from './playerProgress';

export interface Journey {
  profile: PlayerProfile;
  daily: DailyState;
  challenge: ChallengeState;
  league: LeagueState;
  stars: StarState;
  today: string;
}

export const numberText = (n: number) => n.toLocaleString('ca-ES');
const points = (n: number) => numberText(n) + ' punts';
const high = (values: number[]) => values.reduce((a, b) => Math.max(a, b), 0);
const duration = (r: { seconds?: number }) => r.seconds ? ' · ' + formatTime(r.seconds) : '';
const hints = (n: number) => n === 0 ? 'sense pistes' : n === 1 ? '1 pista' : n + ' pistes';

function entries<T>(data: Record<string, T>, today: string) {
  return Object.keys(data).filter(day => day <= today).sort().reverse().map(day => [day, data[day]] as const);
}

export function readGames(today: string) {
  const doku = loadDoku(today);
  const four = loadFour(today);
  const glyph = loadGlyph(today);
  const crack = loadCrack(today);
  const codes = loadCodi(today);
  const cases = readCases();
  function pathResults(progress: PathProgress, advanced?: PathProgress) {
    // Conservem la corba i les ratxes. Només les victòries del catàleg actual
    // completen els taulers que ofereix el selector.
    const recent = [
      ...progress.recent.map(r => ({ ...r, title: 'Nivell ' + (r.level + 1) })),
      ...(advanced?.recent ?? []).map(r => ({ ...r, title: 'Avançat · Repte ' + (r.level + 1) })),
    ].filter(r => r.day <= today).sort((a, b) => b.day.localeCompare(a.day)).slice(0, 60);
    return {
      solved: Object.values(progress.best).filter(r => r.day <= today),
      archived: advanced ? Object.values(advanced.best).filter(r => r.day <= today).length : 0,
      recent,
      run: dayStreak([...progress.days, ...(advanced?.days ?? [])], today),
    };
  }
  const record = readRecord();
  return {
    doku: entries(doku.daily, today), dokuStreak: streaks(doku.daily, today), archive: Object.keys(doku.archive).length,
    dailyColles: entries(loadDailyColles(today).daily, today),
    ponts: entries(loadPonts(today).daily, today),
    four: entries(four.daily, today),
    fourStreak: streaks(four.daily, today), randomWins: four.randomWins,
    glyph: entries(glyph.results, today),
    codes: codeStats(codes.daily, today, codes.previous), randomCodes: codes.random,
    solvedCodes: entries({ ...codes.previous, ...codes.daily }, today).filter(([, r]) => r.solved),
    stairs: pathResults(readStairs()),
    togans: pathResults(readTogans(), readAdvanced()),
    jumps: pathResults(readJumps()),
    colles: pathResults(readColles()),
    piles: pathResults(readPiles()),
    winds: pathResults(readWinds()),
    pinya: pathResults(readPinya()),
    levels: levelGames.map(({ name, read }) => ({ name, ...pathResults(read()) })),
    cases: entries(cases.daily, today), practiceWins: cases.practiceWins,
    crack: entries(crack.daily, today), training: crack.training,
    postcards: Object.values(readAlbum()).filter(Boolean).length, chests: readOpenedChests().size,
    adventure: readProgress(), marks: readMarks(), stars: Object.values(readStars()),
    record: Number.isSafeInteger(record) ? record : 0,
  };
}

export interface GameSummary {
  name: string;
  highlight: string;
  details: [string, string | number][];
  trend?: { label: string; values: number[]; lower?: boolean; notes?: string[] };
}

export function playerReport({ profile, daily, today, league, challenge, stars }: Journey, games: ReturnType<typeof readGames>) {
  const { doku, dokuStreak, four, fourStreak, glyph, crack, training, adventure, marks, record } = games;
  function runs(entries: (readonly [string, unknown])[]): [string, number][] {
    const { current, best } = dayStreak(entries.map(([day]) => day), today);
    return [['Ratxa actual', current], ['Millor ratxa', best]];
  }
  function pathSummary(name: string, label: string, levels: number, { solved, archived, recent, run }: typeof games.stairs): GameSummary {
    return {
      name, highlight: solved.length + ' de ' + levels + ' resolts',
      details: [['Ratxa actual (dies)', run.current], ['Millor ratxa (dies)', run.best],
        ['Sense pistes', solved.filter(r => !r.hints).length],
        ...(archived ? [['Avançats resolts', archived] as [string, number]] : [])],
      trend: { label, lower: true, values: recent.map(r => r.seconds / r.tiles),
        notes: recent.map(r => r.title + ' · ' + formatTime(r.seconds) + ' · ' + hints(r.hints)) },
    };
  }
  const results = daily.results.filter(r => r.day <= today);
  const wins = results.filter(r => r.won).length;
  const dokuScores = doku.flatMap(([, r]) => {
    const n = scoreFor(r);
    return n === undefined ? [] : [n];
  });
  const activity = dailyActivity(today, [
    { name: 'Remigi', days: Object.fromEntries(results.map(r => [r.day, (r.won ? 'Victòria' : 'Derrota') + ' · ' + r.moves + ' torns'])) },
    { name: 'RemiDoku', days: Object.fromEntries(doku.map(([d, r]) => [d, r.moves + ' moviments · ' + hints(r.hints) + duration(r)])) },
    { name: 'RemiQuatre', days: Object.fromEntries(four.map(([d, r]) => [d, r.moves + ' moviments' + duration(r)])) },
    { name: 'RemiGlífic', days: Object.fromEntries(glyph.map(([d, r]) => [d, hints(r.hints) + duration(r)])) },
    { name: 'RemiColles', days: Object.fromEntries(games.dailyColles.map(([d, r]) => [d, hints(r.hints) + duration(r)])) },
    // El cinquè repte va ser el RemiPonts fins al relleu. El dia del canvi només en compta un.
    { name: 'RemiPonts', days: Object.fromEntries(games.ponts.filter(([d]) => d <= collesDay && !games.dailyColles.some(([c]) => c === d)).map(([d, r]) => [d, r.moves + ' moviments · ' + hints(r.hints) + duration(r)])) },
    // I abans del RemiPonts, el RemiCrack del dia.
    { name: 'RemiCrack', days: Object.fromEntries(crack.filter(([d]) => d < launchDay).map(([d, r]) => [d, points(r.score)])) },
  ], 5);

  const fallingScores: Goal['targets'] = [100, 1000, 5000];
  const goals: Goal[] = [
    { game: 'Remigi', metric: 'Victòries en joc lliure', value: profile.wins, targets: [1, 10, 50] },
    { game: 'Partida del dia', metric: 'Victòries', value: wins, targets: [1, 7, 30] },
    { game: 'RemiDoku', metric: 'Taulers diaris resolts', value: doku.length, targets: [1, 7, 30] },
    { game: 'RemiQuatre', metric: 'Taulers diaris resolts', value: four.length, targets: [1, 7, 30] },
    { game: 'RemiGlífic', metric: 'Enigmes diaris resolts', value: glyph.length, targets: [1, 7, 30] },
    { game: 'RemiColles', metric: 'Taulers diaris resolts', value: games.dailyColles.length, targets: [1, 7, 30] },
    { game: 'RemiPonts', metric: 'Taulers diaris resolts', value: games.ponts.length, targets: [1, 7, 30] },
    { game: 'RemiCrack del dia', metric: 'Partides acabades', value: crack.length, targets: [1, 7, 30] },
    { game: 'RemiCodi', metric: 'Codis diaris resolts', value: games.codes.won, targets: [1, 7, 30] },
    { game: 'RemiSospita', metric: 'Casos diaris resolts', value: games.cases.length, targets: [1, 7, 30] },
    { game: 'RemiGraons', metric: 'Taulers diferents resolts', value: games.stairs.solved.length, targets: [1, 15, LEVELS] },
    { game: 'Togans', metric: 'Taulers diferents resolts', value: games.togans.solved.length + games.togans.archived, targets: [1, 15, ORIGINALS] },
    { game: 'RemiSalts', metric: 'Nivells diferents resolts', value: games.jumps.solved.length, targets: [1, 30, JUMP_LEVELS] },
    { game: 'RemiColles · nivells', metric: 'Nivells diferents resolts', value: games.colles.solved.length, targets: [1, 30, COLLES_LEVELS] },
    { game: 'RemiPiles', metric: 'Nivells diferents resolts', value: games.piles.solved.length, targets: [1, 30, PILES_LEVELS] },
    { game: 'RemiVent', metric: 'Nivells diferents resolts', value: games.winds.solved.length, targets: [1, 30, WIND_LEVELS] },
    { game: 'RemiPinya', metric: 'Nivells diferents resolts', value: games.pinya.solved.length, targets: [1, 30, PINYA_LEVELS] },
    ...games.levels.map(({ name, solved }): Goal => ({ game: name + ' · nivells', metric: 'Nivells diferents resolts', value: solved.length, targets: [1, 30, DAILY_LEVELS] })),
    { game: 'RemiCrack Aventura', metric: 'Nivells superats', value: adventure.level - 1, targets: [1, 25, 100] },
    { game: 'Tretigis', metric: 'Rècord de punts', value: record, targets: fallingScores },
    { game: 'Remigi TV', metric: 'Estrelles', value: stars.stars, targets: [1, 15, 75] },
  ];

  const season = league.season;
  const current = challenge.current;
  const summaries: GameSummary[] = [
    { name: 'Partida del dia', highlight: results.length ? wins + ' de ' + results.length + ' guanyades' : '—',
      details: [['Ratxa de victòries', currentStreak(daily, today)], ['Millor ratxa', bestStreak(daily)]],
      trend: { label: 'Victòries (%)', values: results.map(r => r.won ? 100 : 0) } },
    { name: 'RemiDoku', highlight: doku.length + (doku.length === 1 ? ' resolt' : ' resolts'),
      details: [['Sense pistes', doku.filter(([, r]) => !r.hints).length], ['Millor puntuació', dokuScores.length ? points(high(dokuScores)) : '—'],
        ['Ratxa actual', dokuStreak.current], ['Millor ratxa', dokuStreak.best], ['Anteriors resolts a l’arxiu', games.archive]],
      trend: { label: 'Punts', values: dokuScores } },
    { name: 'RemiQuatre', highlight: four.length + (four.length === 1 ? ' resolt' : ' resolts'),
      details: [['Ratxa actual', fourStreak.current], ['Millor ratxa', fourStreak.best],
        ['Aleatòries resoltes', games.randomWins]],
      trend: { label: 'Moviments per tauler', lower: true, values: four.map(([, r]) => r.moves) } },
    { name: 'RemiGlífic', highlight: glyph.length + (glyph.length === 1 ? ' resolt' : ' resolts'),
      details: [...runs(glyph), ['Sense pistes', glyph.filter(([, r]) => !r.hints).length]],
      trend: { label: 'Pistes per enigma', lower: true, values: glyph.map(([, r]) => r.hints) } },
    { name: 'RemiColles', highlight: games.dailyColles.length + (games.dailyColles.length === 1 ? ' resolt' : ' resolts'),
      details: [...runs(games.dailyColles), ['Sense pistes', games.dailyColles.filter(([, r]) => !r.hints).length],
        ['Sense fer cap pas enrere', games.dailyColles.filter(([, r]) => !r.undos).length]],
      trend: { label: 'Segons per tauler', lower: true, values: games.dailyColles.map(([, r]) => r.seconds) } },
    { name: 'RemiPonts', highlight: games.ponts.length + (games.ponts.length === 1 ? ' resolt' : ' resolts'),
      details: [...runs(games.ponts), ['Sense pistes', games.ponts.filter(([, r]) => !r.hints).length]],
      trend: { label: 'Moviments per tauler', lower: true, values: games.ponts.map(([, r]) => r.moves) } },
    { name: 'RemiCrack del dia', highlight: crack.length ? 'Rècord · ' + points(high(crack.map(([, r]) => r.score))) : '—',
      details: [...runs(crack), ['Partides del dia', crack.length], ['Cadena més llarga', high(crack.map(([, r]) => r.longestChain))],
        ['Entrenaments', training.played], ['Rècord d’entrenament', training.played ? points(training.best) : '—']],
      trend: { label: 'Punts', values: crack.map(([, r]) => r.score) } },
    { name: 'RemiCodi', highlight: games.codes.won + ' de ' + games.codes.played + ' resolts',
      details: [['Ratxa actual', games.codes.current], ['Millor ratxa', games.codes.best],
        ['A l’atzar', games.randomCodes.won + ' de ' + games.randomCodes.played]],
      trend: { label: 'Intents per codi resolt', lower: true, values: games.solvedCodes.map(([, r]) => r.tries) } },
    { name: 'RemiSospita', highlight: games.cases.length + (games.cases.length === 1 ? ' cas resolt' : ' casos resolts'),
      details: [...runs(games.cases), ['Sense pistes', games.cases.filter(([, r]) => !r.hints).length],
        ['Hipòtesis provades', games.cases.reduce((sum, [, r]) => sum + r.trials, 0)], ['Casos a l’atzar resolts', games.practiceWins]],
      trend: { label: 'Pistes per cas', lower: true, values: games.cases.map(([, r]) => r.hints) } },
    pathSummary('RemiGraons', 'Segons per graó', LEVELS, games.stairs),
    pathSummary('Togans', 'Segons per fitxa', TOGANS_LEVELS, games.togans),
    pathSummary('RemiSalts', 'Segons per salt', JUMP_LEVELS, games.jumps),
    pathSummary('RemiColles · nivells', 'Segons per fitxa', COLLES_LEVELS, games.colles),
    pathSummary('RemiPiles', 'Segons per fitxa', PILES_LEVELS, games.piles),
    pathSummary('RemiVent', 'Segons per vent', WIND_LEVELS, games.winds),
    pathSummary('RemiPinya', 'Segons per fitxa', PINYA_LEVELS, games.pinya),
    ...games.levels.map(game => pathSummary(game.name + ' · nivells', 'Segons per pas', DAILY_LEVELS, game)),
    { name: 'RemiCrack Aventura', highlight: 'Nivell ' + adventure.level,
      details: [['Rècord', points(adventure.best)], ['Estrelles', games.stars.reduce((sum, n) => sum + n, 0)],
        ['Nivells amb tres estrelles', games.stars.filter(n => n === 3).length],
        ['Cofres oberts', games.chests], ['Postals de l’àlbum', games.postcards], ['Millor ratxa', marks.best], ['Temps de joc', formatPlayTime(marks.time)]] },
    { name: 'Tretigis', highlight: record ? points(record) : '—', details: [['Rècord personal', points(record)], ['Propera medalla', fallingScores.find(n => n > record)?.toLocaleString('ca-ES') ?? 'Or assolit']] },
    { name: 'Repte', highlight: current ? signed(challengeTotal(current)) + ' punts' : '—',
      details: [['Últim repte', current ? current.games.length + ' de ' + current.config.games + ' partides' : '—'],
        ['Reptes acabats al registre', challenge.history.length], ['Primers llocs', challenge.history.filter(r => r.place === 1).length]] },
    { name: 'Lliga', highlight: season?.played ? ordinal(rankOf(season)) + ' lloc' : '—',
      details: [['Temporada', season?.name ?? '—'], ['Jornades jugades', season ? season.played + ' de ' + season.config.rounds : '—'],
        ['Temporades al registre', league.career.seasons.length], ['Títols', league.career.seasons.filter(r => r.rank === 1).length]] },
  ];
  return { activity, awards: medalProgress(goals), summaries };
}
