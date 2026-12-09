import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  HISTORY_KEY,
  HISTORY_MAX,
  abandonRecord,
  cell2,
  clearHistory,
  exportHistory,
  flushHistory,
  maskRows,
  newRecordId,
  packCells,
  packGrid,
  readHistory,
  recordAction,
  resetHistoryCache,
  starInfo,
  startRecord,
  unpackGrid,
  updateRecord,
  type GameRecord,
} from './historial';
import { createBoard, createRng, emptyCells, fullMask, playMove, scoringMoves, starThresholds, type Grid, type Rng } from './remicrack';

function record(id: string, grid: Grid, rng: Rng): Parameters<typeof startRecord>[0] {
  return {
    id,
    inici: '2026-12-09T10:00:00',
    nivell: 3,
    forma: 'quadrat',
    nom: 'Prova',
    elements: [],
    grau: 2,
    fallades: 0,
    ritme: 'normal',
    parametres: { objectiu: 1000, moviments: 20, ajuda: 0.2, pistes: 3 },
    estrelles: starInfo(starThresholds(1000)),
    assistencia: true,
    tauler: { grid: packGrid(grid), rng: { ...rng }, mask: maskRows(fullMask()), numbers: 3 },
    versio: { generador: 3, regles: 'prova' },
  };
}

/** El tauler sense els identificadors (que no fan res al joc). */
const shape = (g: Grid) => packGrid(g);

describe('historial local de partides', () => {
  let data: Map<string, string>;
  beforeEach(() => {
    data = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => void data.set(k, v),
      removeItem: (k: string) => void data.delete(k),
      clear: () => data.clear(),
    });
    resetHistoryCache();
  });
  afterEach(() => {
    clearHistory();
    vi.unstubAllGlobals();
  });

  it('empaqueta i desempaqueta el tauler sense perdre res del joc', () => {
    const rng = createRng(7);
    const g = createBoard(rng, { numbers: 3 });
    g[0]![0] = { id: 'x', kind: 'die', face: 2, faces: 3 };
    g[0]![1] = { id: 'y', kind: 'tile', color: 'red', value: 2, special: 'doble' };
    g[0]![2] = null;
    const back = unpackGrid(packGrid(g));
    expect(shape(back)).toEqual(shape(g));
    expect(packGrid(g)[0]![0]).toBe('d2/3');
    expect(typeof packGrid(g)[1]![1]).toBe('string');
    expect(packCells(emptyCells())).toBeUndefined();
  });

  it('desa les accions i el resultat, i es guarda en un JSON versionat', () => {
    const rng = createRng(11);
    const g = createBoard(rng, { numbers: 3 });
    startRecord(record('a', g, rng));
    recordAction('a', { tipus: 'invalida', a: [0, 0], b: [0, 1], decisioMs: 1200 });
    recordAction('a', { tipus: 'jugada', a: [0, 0], b: [1, 0], decisioMs: 800 });
    updateRecord('a', (r) => {
      r.estat = 'guanyada';
    });
    flushHistory();
    const saved = JSON.parse(data.get(HISTORY_KEY)!);
    expect(saved.versio).toBe(1);
    expect(saved.joc).toBe('RemiCrack');
    const game = saved.partides[0] as GameRecord;
    expect(game.estat).toBe('guanyada');
    expect(game.accions.map((a) => [a.n, a.tipus])).toEqual([
      [0, 'invalida'],
      [1, 'jugada'],
    ]);
    expect(game.versio.historial).toBe(1);
    expect(game.estrelles.llindars).toEqual([1000, 1250, 1600]);
    expect(JSON.parse(exportHistory()).partides).toHaveLength(1);
  });

  it('en començar-ne una de nova, la que quedava en curs passa a abandonada; i es queda amb les 50 darreres', () => {
    const rng = createRng(3);
    const g = createBoard(rng, { numbers: 3 });
    startRecord(record('primera', g, rng));
    startRecord(record('segona', g, rng));
    expect(readHistory().partides.map((p) => p.estat)).toEqual(['abandonada', 'en-curs']);
    abandonRecord('segona');
    expect(readHistory().partides[1]!.estat).toBe('abandonada');
    // Una d'acabada no torna a abandonada.
    updateRecord('segona', (r) => {
      r.estat = 'perduda';
    });
    abandonRecord('segona');
    expect(readHistory().partides[1]!.estat).toBe('perduda');
    for (let i = 0; i < HISTORY_MAX + 5; i++) startRecord(record(`p${i}`, g, rng));
    flushHistory();
    resetHistoryCache();
    expect(readHistory().partides).toHaveLength(HISTORY_MAX);
    expect(readHistory().partides.at(-1)!.id).toBe(`p${HISTORY_MAX + 4}`);
  });

  it('un historial d’una altra versió o espatllat es descarta', () => {
    data.set(HISTORY_KEY, '{"versio":99,"partides":[]}');
    expect(readHistory().partides).toEqual([]);
    resetHistoryCache();
    data.set(HISTORY_KEY, 'no és JSON');
    expect(readHistory().partides).toEqual([]);
  });

  it('amb el tauler i l’atzar de l’inici i les jugades, es reconstrueix cada tauler', () => {
    const rng = createRng(2026);
    const start = createBoard(rng, { numbers: 3 });
    startRecord(record('r', start, rng));
    // Es juga: cada jugada desa l'atzar i el tauler de després.
    let grid = start;
    for (let i = 0; i < 6; i++) {
      const [a, b] = scoringMoves(grid)[0]!;
      const result = playMove(grid, a, b, rng, { help: 0.2, numbers: 3 });
      recordAction('r', { tipus: 'jugada', a: cell2(a), b: cell2(b), rng: { ...rng }, tauler: packGrid(result.grid) });
      grid = result.grid;
    }
    flushHistory();
    resetHistoryCache();
    // I es reprodueix des del fitxer.
    const game = readHistory().partides.find((p) => p.id === 'r')!;
    const replayRng = { ...game.tauler.rng };
    let replay = unpackGrid(game.tauler.grid);
    for (const action of game.accions) {
      const [ar, ac] = action.a!;
      const [br, bc] = action.b!;
      replay = playMove(replay, { row: ar, col: ac }, { row: br, col: bc }, replayRng, { help: 0.2, numbers: 3 }).grid;
      expect(packGrid(replay)).toEqual(action.tauler);
      expect(replayRng).toEqual(action.rng);
    }
  });

  it('l’identificador no porta res de personal: l’hora i un número', () => {
    expect(newRecordId(new Date(2026, 11, 9, 8, 5, 3), 35)).toBe('20261209080503-z');
  });
});
