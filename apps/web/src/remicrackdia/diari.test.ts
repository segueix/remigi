import { describe, expect, test } from 'vitest';
import { previousDay } from '../dia/daily';
import { dailyGame, dailySeeds, dailyShape, dayIndex, FIRST_DAY, trainingGame } from './diari';
import { applyAction, boardMoves, createGame, rackDrops, shapeMask, type Game } from './motor';
import {
  dailyStart,
  emptyStore,
  historyData,
  parseStore,
  restore,
  savedPlay,
  shareText,
  storeGame,
  STORE_KEY,
} from './desat';
import { dayRanking, rcdEntry, topRows, weekEntry, weekRanking, weekStart, parseWeekEntry } from './ranking';
import { SHAPES, TOTAL_MOVES } from './regles';

const nextDay = (day: string) => {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
};

/** Una jugada qualsevol (la primera baixada o el primer intercanvi). */
function step(game: Game, useRack: boolean): Game {
  const mask = shapeMask(game.shape);
  const drop = useRack ? rackDrops(game.grid, mask, game.rack)[0] : undefined;
  const move = boardMoves(game.grid, mask)[0]!;
  const out = applyAction(game, drop ? { t: 'rack', slot: drop.slot, at: drop.at } : { t: 'swap', a: move.a, b: move.b });
  if (!out.ok) throw new Error(out.why);
  return out.result.game;
}

describe('el repte de cada dia', () => {
  test('la forma no es repeteix mai dos dies seguits i cada volta de set dies les fa servir totes', () => {
    let day = FIRST_DAY;
    let prev = '';
    const seen: string[] = [];
    for (let i = 0; i < 400; i++) {
      const shape = dailyShape(day);
      expect(SHAPES).toContain(shape);
      expect(shape).not.toBe(prev);
      seen.push(shape);
      prev = shape;
      day = nextDay(day);
    }
    for (let k = 0; k + 7 <= seen.length; k += 7) expect(new Set(seen.slice(k, k + 7)).size).toBe(7);
    // Abans del primer dia, també.
    expect(dailyShape(previousDay(FIRST_DAY))).not.toBe(dailyShape(FIRST_DAY));
    expect(dayIndex(FIRST_DAY)).toBe(0);
  });

  test('el mateix dia dona el mateix repte; dies diferents, llavors diferents', () => {
    const a = dailyGame('2026-12-16');
    const b = dailyGame('2026-12-16');
    expect(a).toEqual(b);
    const s1 = dailySeeds('2026-12-16');
    const s2 = dailySeeds('2026-12-17');
    expect(s1.seed).not.toBe(s2.seed);
    expect(s1.rackSeed).not.toBe(s1.seed);
    expect(a.kind).toBe('diari');
    expect(a.movesLeft).toBe(TOTAL_MOVES);
  });

  test('un entrenament és un altre tauler i no és el repte', () => {
    let n = 0;
    const g = trainingGame('2026-12-16', () => [0.123, 0.5][n++ % 2]!);
    expect(g.kind).toBe('entrenament');
    expect(g.seed).not.toBe(dailySeeds('2026-12-16').seed);
  });
});

describe('desat', () => {
  const today = '2026-12-16';

  test('una partida antiga sense versió conserva punts i reposicions', () => {
    let game = dailyGame(today);
    game.version = 'rcd-3';
    for (let k = 0; k < 4; k++) game = step(game, k % 2 === 0);
    const old = { ...emptyStore(), play: { start: dailyStart(today), actions: game.actions } };
    expect(restore(parseStore(JSON.stringify(old), today).play!)).toEqual(game);
  });

  test('es desa després de cada acció i es reprèn exactament', () => {
    let store = emptyStore();
    let game = dailyGame(today);
    for (let k = 0; k < 5; k++) {
      game = step(game, k % 2 === 0);
      store = storeGame(store, game);
      const raw = JSON.stringify(store);
      const loaded = parseStore(raw, today);
      expect(loaded.play).not.toBeNull();
      expect(restore(loaded.play!)).toEqual(game);
    }
    expect(store.daily[today]).toBeUndefined();
  });

  test('un sol intent puntuable: acabat, és el resultat del dia i no es pot tornar a jugar', () => {
    let store = emptyStore();
    let game = dailyGame(today);
    while (!game.finished) {
      game = step(game, game.movesLeft % 3 === 0);
      store = storeGame(store, game, '2026-12-16T10:00:00.000Z');
    }
    const result = store.daily[today]!;
    expect(result.score).toBe(game.score);
    expect(result.moves).toHaveLength(TOTAL_MOVES);
    expect(store.play).toBeNull();
    // Una altra partida del mateix dia no sobreescriu el resultat.
    const again = storeGame(store, game, '2026-12-16T11:00:00.000Z');
    expect(again.daily[today]).toBe(result);
    // Llegit de nou, el resultat hi és i no hi ha partida a mitges.
    const loaded = parseStore(JSON.stringify(store), today);
    expect(loaded.daily[today]!.score).toBe(result.score);
    expect(loaded.play).toBeNull();
    // L'historial té tot el que cal per exportar.
    const data = historyData(loaded, today);
    const g = data.games[0]!;
    expect(g).toMatchObject({ version: game.version, seed: game.seed, shape: game.shape, direct: game.direct, chain: game.chain, score: game.score });
    expect(g.startRack).toHaveLength(3);
    expect(g.startJokers).toHaveLength(2);
    expect(g.moves.filter((m) => m.kind === 'rack').every((m) => m.slot !== undefined && m.placed && m.recovered)).toBe(true);
    expect(shareText(result, 'https://exemple.cat/remicrack-del-dia/')).toContain(`${result.score} punts`);
  });

  test('canvi de dia: la partida d\'ahir a mitges no es reprèn', () => {
    let store = emptyStore();
    const game = step(dailyGame(today), true);
    store = storeGame(store, game);
    expect(parseStore(JSON.stringify(store), today).play).not.toBeNull();
    expect(parseStore(JSON.stringify(store), nextDay(today)).play).toBeNull();
  });

  test('l\'entrenament no toca el resultat ni les ajudes del dia', () => {
    let store = emptyStore();
    let daily = dailyGame(today);
    const boost = applyAction(daily, { t: 'cadenes' });
    if (!boost.ok) throw new Error(boost.why);
    daily = boost.result.game;
    store = storeGame(store, daily);
    let training = trainingGame(today);
    while (!training.finished) {
      training = step(training, false);
      store = storeGame(store, training);
    }
    expect(store.training.played).toBe(1);
    expect(store.training.best).toBe(training.score);
    expect(store.daily[today]).toBeUndefined();
    const back = restore(parseStore(JSON.stringify(store), today).play!);
    expect(back.helps.cadenes).toBe(0);
    expect(back.boost).toBe(4);
  });

  test('un desat del dia amb llavors canviades es reprèn amb les del dia', () => {
    const store = storeGame(emptyStore(), step(dailyGame(today), false));
    const raw = JSON.parse(JSON.stringify(store));
    raw.play.start.seed = 1;
    const loaded = parseStore(JSON.stringify(raw), today);
    expect(loaded.play!.start).toEqual(dailyStart(today));
    expect(savedPlay(restore(loaded.play!)).start).toEqual(dailyStart(today));
  });

  test('un desat il·legible comença de zero', () => {
    expect(parseStore('no és json', today)).toEqual(emptyStore());
    expect(STORE_KEY).toBe('remigi:remicrack-dia:v1');
  });

  test('createGame és el mateix des de l\'especificació desada', () => {
    expect(createGame(dailyStart(today))).toEqual(dailyGame(today));
  });
});

describe('classificació', () => {
  test('per punts, de més a menys; els empats comparteixen posició sense desempat per temps', () => {
    const rows = [
      { id: 'a', data: { alias: 'Anna', points: 120 } },
      { id: 'b', data: { alias: 'Biel', points: 150 } },
      { id: 'c', data: { alias: 'Carla', points: 120 } },
      { id: 'd', data: { alias: 'Dani', points: 90 } },
      { id: 'x', data: { alias: 'Trampa', points: -3 } },
    ];
    const ranked = dayRanking(rows, 'c');
    expect(ranked.map((r) => [r.id, r.place])).toEqual([
      ['b', 1],
      ['a', 2],
      ['c', 2],
      ['d', 4],
    ]);
    expect(ranked.find((r) => r.you)!.id).toBe('c');
    expect(topRows(ranked, 2).map((r) => r.id)).toEqual(['b', 'a', 'c']);
    expect(topRows(ranked, 2).at(-1)!.gap).toBe(true);
  });

  test('la setmana va de dilluns a diumenge i suma un resultat per dia', () => {
    expect(weekStart('2026-12-14')).toBe('2026-12-14'); // dilluns
    expect(weekStart('2026-12-16')).toBe('2026-12-14');
    expect(weekStart('2026-12-20')).toBe('2026-12-14'); // diumenge
    expect(weekStart('2026-12-21')).toBe('2026-12-21');
    const mon = weekEntry('Anna', '2026-12-14', 100, null);
    const wed = weekEntry('Anna', '2026-12-16', 80, mon);
    expect(wed).toEqual({ alias: 'Anna', days: { '20261214': 100, '20261216': 80 }, total: 180 });
    // El mateix dia no es pot afegir dos cops.
    expect(weekEntry('Anna', '2026-12-16', 500, wed)).toBe(wed);
    expect(parseWeekEntry({ alias: 'Anna', days: { '20261214': 100 }, total: 999 })).toBeNull();
    const ranked = weekRanking(
      [
        { id: 'a', data: wed },
        { id: 'b', data: weekEntry('Biel', '2026-12-15', 180, null) },
      ],
      null,
    );
    expect(ranked.map((r) => r.place)).toEqual([1, 1]);
  });

  test('els punts invàlids no es publiquen', () => {
    expect(() => rcdEntry('Anna', -1)).toThrow();
    expect(() => rcdEntry('Anna', 1.5)).toThrow();
    expect(rcdEntry('Anna', 100000).points).toBe(100000);
    expect(() => rcdEntry('Anna', 10_000_000)).toThrow();
    expect(rcdEntry('  Anna  ', 0).points).toBe(0);
  });
});
