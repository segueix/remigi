import { applyMove, createEngine, type GameState, type Meld, type NumberTile, type Tile, type TileColor } from '@remigi/core';
import { describe, expect, it, vi } from 'vitest';
import { GAME_LOG_MAX, loadGameLog, logGame, updateLoggedGame } from '../state/gameLog';
import { TV_SUGGEST_ERROR, accuracyPercent, computeAccuracy, judgeTurn, suggestTv } from './accuracy';
import { addToArchive, archiveId, loadArchive, setArchiveAccuracy } from './archive';
import { liveMove, newLiveGame, step } from './broadcast';
import { EMPTY_MEMORY } from './commentary';
import { replayStates, type Recording } from './recording';
import { MAX_ERROR_MOMENTS, challengeLine, selectHighlights, transitionLines, summaryIntro, summaryScript } from './highlights';
import { createAnnouncer, prepareSummaryVoices, RETRY_DELAYS_MS } from './veus';

function t(color: TileColor, value: number, copy = 'a'): NumberTile {
  return { id: `${color}-${value}-${copy}`, kind: 'number', color, value };
}

function table(racks: Tile[][], board: Meld[] = []): GameState {
  return {
    seed: 1,
    bag: [t('black', 13, 'b')],
    board,
    players: racks.map((rack, i) => ({
      id: `p${i + 1}`,
      name: i === 0 ? 'Anna' : 'Bernat',
      kind: i === 0 ? ('human' as const) : ('ai' as const),
      ...(i === 0 ? {} : { aiLevel: 'medium' }),
      rack,
      hasOpened: true,
    })),
    currentPlayer: 0,
    turn: 1,
    consecutivePasses: 0,
    status: 'playing',
  };
}

/** Una partida sencera: el primer jugador fa de «jugador» (humà) i juga com un bot de nivell novell. */
function playedGame(): Recording {
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const live = newLiveGame(3, random);
  const start: GameState = {
    ...live,
    players: live.players.map((player, i) => (i === 0 ? { ...player, name: 'Marta', kind: 'human', aiLevel: 'rookie' } : player)),
  };
  const engine = createEngine({ seed: 3 });
  const moves = [];
  let state = start;
  while (state.status === 'playing' && moves.length < 500) {
    const mover = state.players[state.currentPlayer];
    // El «jugador» juga com un novell: s'equivoca de tant en tant.
    const move =
      mover.kind === 'human'
        ? engine.play({ ...state, players: state.players.map((p) => ({ ...p, kind: 'ai' as const })) }, {
            playerIndex: state.currentPlayer,
          }).move
        : liveMove(state, engine);
    moves.push(move);
    state = applyMove(state, move);
  }
  return { start, moves };
}

function memoryStore() {
  const data = new Map<string, string>();
  return { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => void data.set(key, value) };
}

describe('la precisió del jugador', () => {
  const best = (state: GameState) => createEngine().analyze(state).bestPlay;

  it('robar havent-hi jugada és una errada; sense jugada possible, el torn no compta', () => {
    const withPlay = table([[t('red', 5), t('red', 6), t('red', 7), t('blue', 1)], [t('blue', 2)]]);
    const drawn = applyMove(withPlay, { type: 'draw' });
    expect(judgeTurn(withPlay, drawn, { type: 'draw' }, best(withPlay))).toEqual({ decision: true, error: true, kind: 'oblidada' });

    const nothing = table([[t('red', 1), t('blue', 9)], [t('blue', 2)]]);
    const drawnToo = applyMove(nothing, { type: 'draw' });
    expect(judgeTurn(nothing, drawnToo, { type: 'draw' }, best(nothing))).toEqual({ decision: false, error: false, kind: null });
  });

  it('una jugada clarament curta és una errada; la completa, un encert', () => {
    const before = table([
      [t('red', 5), t('red', 6), t('red', 7), t('red', 8), t('red', 9), t('blue', 1)],
      [t('blue', 2)],
    ]);
    const short: Meld[] = [[t('red', 5), t('red', 6), t('red', 7)]];
    const shortAfter = applyMove(before, { type: 'play', board: short });
    expect(judgeTurn(before, shortAfter, { type: 'play', board: short }, best(before))).toMatchObject({ error: true, kind: 'curta' });
    const full: Meld[] = [[t('red', 5), t('red', 6), t('red', 7), t('red', 8), t('red', 9)]];
    const fullAfter = applyMove(before, { type: 'play', board: full });
    expect(judgeTurn(before, fullAfter, { type: 'play', board: full }, best(before))).toMatchObject({ decision: true, error: false });
  });

  it('el percentatge i quan es proposa la TV', () => {
    expect(accuracyPercent(0, 0)).toBe(100);
    expect(accuracyPercent(10, 1)).toBe(90);
    expect(accuracyPercent(3, 1)).toBe(67);
    expect(suggestTv(undefined)).toBe(false);
    expect(suggestTv(100 - TV_SUGGEST_ERROR + 1)).toBe(false);
    expect(suggestTv(100 - TV_SUGGEST_ERROR)).toBe(true);
  });

  it('coincideix amb les errades que diu en Grau a la Remigi TV', async () => {
    const recording = playedGame();
    const human = recording.start.players[0];
    const result = await computeAccuracy(recording, human.id, { budgetMs: 1000 });
    let memory = EMPTY_MEMORY;
    let state = recording.start;
    const lines: string[] = [];
    recording.moves.forEach((move, index) => {
      const next = step(state, move, index, memory, undefined, { origin: 'lliga', focusId: human.id });
      memory = next.memory;
      state = next.step.after;
      lines.push(...next.step.comment.lines.map((line) => line.text));
    });
    expect(result).not.toBeNull();
    expect(result!.decisions).toBe(memory.decisions?.[human.id] ?? 0);
    expect(result!.errors).toBe(memory.misses[human.id] ?? 0);
    expect(result!.decisions).toBeGreaterThan(0);
    // La retransmissió és la del jugador: ho diu a la presentació i en dona la precisió al final.
    expect(lines[0]).toContain('una jornada de la lliga de Marta');
    expect(lines.at(-1)).toContain(`Precisió de Marta: ${result!.accuracy} %`);
    for (const text of lines) expect(text).not.toMatch(/undefined|null|NaN/);
  });

  it('es pot cancel·lar', async () => {
    const recording = playedGame();
    expect(await computeAccuracy(recording, recording.start.players[0].id, { budgetMs: 0, cancelled: () => true })).toBeNull();
  });
});

describe('l’arxiu i l’historial de partides', () => {
  it('la precisió s’apunta a la gravació', () => {
    const store = memoryStore();
    const recording = playedGame();
    addToArchive(store, recording, 'dia', undefined, 5000);
    const id = archiveId(5000, recording.start.seed);
    setArchiveAccuracy(store, id, { accuracy: 80, errors: 2, decisions: 10 });
    expect(loadArchive(store)[0]).toMatchObject({ id, origin: 'dia', accuracy: 80, errors: 2, decisions: 10 });
  });

  it('totes les partides entren a l’historial, amb el mode, i es poden completar', () => {
    const store = memoryStore();
    logGame(store, { id: 'a', at: 1, mode: 'lliga', won: true, rivals: ['Pere'] });
    logGame(store, { id: 'b', at: 2, mode: 'dia', won: false, rivals: ['Rosa', 'Joan'] });
    updateLoggedGame(store, 'a', { accuracy: 75, errors: 1, decisions: 4 });
    const log = loadGameLog(store);
    expect(log.map((game) => game.id)).toEqual(['b', 'a']);
    expect(log[1]).toMatchObject({ mode: 'lliga', accuracy: 75 });
    for (let i = 0; i < GAME_LOG_MAX + 5; i++) logGame(store, { id: `x${i}`, at: i, mode: 'lliure', won: true, rivals: [] });
    expect(loadGameLog(store)).toHaveLength(GAME_LOG_MAX);
  });

  it('les dades malmeses no trenquen l’historial', () => {
    const store = memoryStore();
    store.setItem('remigi:partides', '{"no":"llista"}');
    expect(loadGameLog(store)).toEqual([]);
    store.setItem('remigi:partides', JSON.stringify([{ id: 'a', at: 1, mode: 'invent', won: true, rivals: [] }]));
    expect(loadGameLog(store)).toEqual([]);
  });
});

describe('el resum de moments destacats', () => {
  it('els moments coincideixen amb la precisió', async () => {
    const recording = playedGame();
    const result = (await computeAccuracy(recording, recording.start.players[0].id, { budgetMs: 1000 }))!;
    expect(result.moments.filter((moment) => moment.k !== 'b')).toHaveLength(result.errors);
    for (const moment of result.moments) {
      expect(recording.start.players.length).toBeGreaterThan(0);
      expect(moment.n).toBeGreaterThan(0);
    }
  });

  it('tria les errades més grosses, les jugades decisives i el final, no la sortida rutinària', async () => {
    const recording = playedGame();
    const states = replayStates(recording);
    const focus = recording.start.players[0].id;
    const result = (await computeAccuracy(recording, focus, { budgetMs: 1000 }))!;
    const highlights = selectHighlights(states, focus, result.moments);
    expect(highlights.indexes).toEqual([...highlights.indexes].sort((a, b) => a - b));
    expect(highlights.indexes.at(-1)).toBe(recording.moves.length - 1);
    const opening = states.findIndex((state, i) => i + 1 < states.length && state.currentPlayer === 0 && !state.players[0].hasOpened && states[i + 1].players[0].hasOpened);
    if (opening >= 0 && opening !== recording.moves.length - 1 && !result.moments.some((m) => m.i === opening)) {
      expect(highlights.indexes).not.toContain(opening);
    }
    expect(highlights.errors.size).toBe(Math.min(MAX_ERROR_MOMENTS, result.errors));
    expect(highlights.hiddenErrors).toBe(result.errors - highlights.errors.size);
    for (const index of highlights.errors) expect(highlights.indexes).toContain(index);
    // Moltes errades: només entren les que deixaven més fitxes.
    const many = Array.from({ length: 12 }, (_, i) => ({ i: i * 2, k: 'o' as const, n: i % 4 }));
    const capped = selectHighlights(states, focus, many);
    expect(capped.errors.size).toBe(MAX_ERROR_MOMENTS);
    expect(capped.hiddenErrors).toBe(12 - MAX_ERROR_MOMENTS);
    expect([...capped.errors].every((i) => many.find((m) => m.i === i)!.n >= 1)).toBe(true);
  });

  it('els salts són diàlegs contextuals, també entre reptes consecutius', () => {
    const recording = playedGame();
    const states = replayStates(recording);
    const focus = states[0].players[0].id;
    const lines = transitionLines(states, 0, 6, focus, true);
    expect(lines.map((line) => line.speaker)).toEqual(['elia', 'grau']);
    expect(lines.every((line) => line.at === 'abans')).toBe(true);
    expect(lines.map((line) => line.text).join(' ')).not.toMatch(/undefined|NaN|6 torns/);
    expect(transitionLines(states, 0, 0, focus, true)).toEqual([]);
    expect(transitionLines(states, 3, 3, focus, true)).toHaveLength(2);
    expect(transitionLines(states, 0, 6, focus, true)).toEqual(lines);
  });

  it('no mostra una sortida rutinària si no és un moment rellevant', () => {
    const start = table([[t('red', 10), t('red', 11), t('red', 12), t('black', 2)], [t('blue', 1), t('blue', 2), t('blue', 3), t('black', 4)]]);
    start.players[0].hasOpened = false;
    const opened = { ...start, players: start.players.map((p, i) => i === 0 ? { ...p, hasOpened: true, rack: p.rack.slice(3) } : p), currentPlayer: 1 };
    const highlights = selectHighlights([start, opened, opened], start.players[0].id, []);
    expect(highlights.indexes).toEqual([1]);
  });

  it('la presentació i el final del resum', async () => {
    const recording = playedGame();
    const states = replayStates(recording);
    const focus = recording.start.players[0];
    const result = (await computeAccuracy(recording, focus.id, { budgetMs: 1000 }))!;
    const highlights = selectHighlights(states, focus.id, result.moments);
    const intro = summaryIntro(recording.start, focus.id, 'dia', result, highlights);
    expect(intro[0].text).toContain('la partida del dia de Marta');
    expect(intro[1].text).toContain(`Precisió del ${result.accuracy} %`);
    // Al resum, el comentarista no torna a presentar la partida i dona la precisió de tota la partida.
    const context = { origin: 'dia' as const, focusId: focus.id, summary: true, accuracy: result };
    const first = step(recording.start, recording.moves[0], 0, EMPTY_MEMORY, undefined, context, false);
    expect(first.step.comment.lines.some((line) => line.text.includes('Benvinguts'))).toBe(false);
    let memory = EMPTY_MEMORY;
    let last = null as ReturnType<typeof step> | null;
    recording.moves.forEach((move, index) => {
      last = step(states[index], move, index, memory, undefined, context, highlights.indexes.includes(index));
      memory = last.memory;
    });
    expect(last!.step.comment.lines.at(-1)!.text).toContain(`Precisió de Marta: ${result.accuracy} %`);
    expect(last!.step.comment.lines.some((line) => line.text.includes('Errades de la partida'))).toBe(false);
  });
});

describe('el resum es prepara sencer abans de començar', () => {
  it('el guió té totes les frases en ordre: presentació, salts, «Ho veus?» i comentaris', async () => {
    const recording = playedGame();
    const states = replayStates(recording);
    const focus = recording.start.players[0];
    const result = (await computeAccuracy(recording, focus.id, { budgetMs: 1000 }))!;
    const highlights = selectHighlights(states, focus.id, result.moments);
    const intro = summaryIntro(recording.start, focus.id, 'lliure', result, highlights);
    const comments = (index: number) => [{ speaker: 'elia' as const, text: `moment ${index}` }];
    const script = summaryScript(states, recording.moves, intro, highlights, comments);
    expect(script.slice(0, 2)).toEqual(intro);
    const asks = [...highlights.errors].map((index) => challengeLine('Marta', index).text);
    expect(script.filter((line) => asks.includes(line.text))).toHaveLength(highlights.errors.size);
    const moments = script.filter((line) => line.text.startsWith('moment ')).map((line) => Number(line.text.slice(7)));
    expect(moments).toEqual(highlights.indexes);
    // El diàleg que se sentirà també és al guió de preparació de veus.
    let from = 0;
    for (const index of highlights.indexes) {
      for (const line of transitionLines(states, from, index, focus.id, highlights.errors.has(index))) {
        expect(script).toContainEqual(line);
      }
      from = index + 1;
    }
    // Cada «Ho veus?» va just abans del comentari del seu moment.
    for (const index of highlights.errors) {
      const at = script.findIndex((line) => line.text === `moment ${index}`);
      expect(script[at - 1].text).toBe(challengeLine('Marta', index).text);
    }
  });

  it('les veus es preparen i es baixen abans: després sonen sense tornar a Matxa', async () => {
    const client = { synthesize: vi.fn(() => Promise.resolve('https://x/a.wav')) };
    const prefetch = vi.fn(async () => new Blob(['àudio']));
    const played: string[] = [];
    vi.stubGlobal(
      'Audio',
      class {
        onended: (() => void) | null = null;
        pause = vi.fn();
        constructor(url: string) {
          played.push(url);
        }
        play() {
          setTimeout(() => this.onended?.(), 0);
          return Promise.resolve();
        }
      },
    );
    try {
      const announcer = createAnnouncer('matxa', client, { prefetch });
      expect(await announcer.ready('Hola', 'elia')).toBe(true);
      await announcer.speak('Hola', 'elia');
      expect(client.synthesize).toHaveBeenCalledTimes(1);
      expect(prefetch).toHaveBeenCalledTimes(1);
      expect(played).toEqual([expect.stringMatching(/^blob:/)]);
      // Si Matxa no respon, `ready` ho diu sense penjar-se; sense veus, sempre a punt.
      const failing = createAnnouncer('matxa', { synthesize: () => Promise.reject(new Error('dorm')) });
      expect(await failing.ready('Hola', 'grau')).toBe(false);
      expect(await createAnnouncer('cap', client).ready('Hola', 'grau')).toBe(true);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('el progrés del resum espera la primera frase encara que les següents ja estiguin a punt', async () => {
    vi.useFakeTimers();
    try {
      const progress = vi.fn();
      const first = vi.fn().mockResolvedValueOnce(false).mockResolvedValue(true);
      const ready = vi.fn((text: string) => text === '1' ? first() : Promise.resolve(true));
      const script = ['1', '2', '3', '4', '5'].map((text) => ({ text, speaker: 'elia' as const }));
      const controller = new AbortController();
      const prepared = prepareSummaryVoices(script, { ready }, controller.signal, progress);

      await vi.advanceTimersByTimeAsync(0);
      expect(ready).toHaveBeenCalledWith('5', 'elia');
      expect(progress).not.toHaveBeenCalled();
      await vi.advanceTimersByTimeAsync(RETRY_DELAYS_MS[0]);
      await prepared;
      expect(first).toHaveBeenCalledTimes(2);
      expect(progress.mock.calls).toEqual([[5]]);
    } finally {
      vi.useRealTimers();
    }
  });
});
