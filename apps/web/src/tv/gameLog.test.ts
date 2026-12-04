import { applyMove, createEngine, createGame, type GameState } from '@remigi/core';
import { describe, expect, test } from 'vitest';
import {
  addToHistory,
  decodeBoard,
  decodeTile,
  encodeBoard,
  encodeTile,
  inferMove,
  loadHistory,
  loadRecording,
  recordStep,
  recordingFor,
  replayLog,
  saveRecording,
  startLog,
  stateSignature,
  TV_HISTORY_LIMIT,
  validLog,
  type GameLog,
} from './gameLog';

function memoryStore(): Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  };
}

/** Una partida de bots sencera, amb tots els estats. */
function botGame(seed: number): GameState[] {
  const engine = createEngine({ seed });
  let state = createGame({
    seed,
    firstPlayer: 1,
    players: [
      { name: 'Tu', kind: 'human' },
      { name: 'GuineuAstuta', kind: 'ai', aiLevel: 'medium' },
      { name: 'LlopDeNit', kind: 'ai', aiLevel: 'expert' },
    ],
  });
  const states = [state];
  while (state.status === 'playing' && states.length < 500) {
    state = applyMove(state, engine.play(state, { playerIndex: state.currentPlayer, level: 'medium' }).move);
    states.push(state);
  }
  return states;
}

describe('codificació compacta', () => {
  test('cada fitxa va i torna', () => {
    expect(encodeTile({ id: 'red-7-a', kind: 'number', color: 'red', value: 7 })).toBe('r7a');
    expect(encodeTile({ id: 'black-13-b', kind: 'number', color: 'black', value: 13 })).toBe('k13b');
    expect(encodeTile({ id: 'joker-b', kind: 'joker' })).toBe('jb');
    expect(decodeTile('o12a')).toEqual({ id: 'orange-12-a', kind: 'number', color: 'orange', value: 12 });
    expect(decodeTile('ja')).toEqual({ id: 'joker-a', kind: 'joker' });
    expect(() => decodeTile('x9a')).toThrow();
  });

  test('la taula va i torna, també buida', () => {
    const states = botGame(7);
    for (const state of states) expect(decodeBoard(encodeBoard(state.board))).toEqual(state.board);
    expect(decodeBoard('')).toEqual([]);
  });
});

describe('enregistrament i reproducció', () => {
  test('una partida sencera es reprodueix exactament', () => {
    const states = botGame(42);
    expect(states[states.length - 1].status).toBe('finished');
    let log: GameLog | null = startLog(states[0], 'lliure', '2026-12-03T10:00:00.000Z');
    expect(log).not.toBeNull();
    for (let i = 1; i < states.length; i++) log = recordStep(log, states[i - 1], states[i], 'lliure');
    expect(log!.moves).toHaveLength(states.length - 1);
    const replayed = replayLog(log!);
    expect(replayed.map(stateSignature)).toEqual(states.map(stateSignature));
    expect(validLog(JSON.parse(JSON.stringify(log)))).toBe(true);
    // Una partida d'uns quants kB com a molt.
    expect(JSON.stringify(log).length).toBeLessThan(20_000);
  });

  test('robar i jugar es dedueixen del canvi d’estat', () => {
    const states = botGame(3);
    for (let i = 1; i < states.length; i++) {
      const move = inferMove(states[i - 1], states[i]);
      expect(move).not.toBeNull();
      expect(stateSignature(applyMove(states[i - 1], move!))).toBe(stateSignature(states[i]));
    }
    // Dos estats que no són un moviment: no s'hi entén res.
    expect(inferMove(states[0], states[5])).toBeNull();
  });

  test('una partida nova a mig enregistrament en comença un altre', () => {
    const a = botGame(11);
    const b = botGame(12);
    let log = startLog(a[0], 'lliga');
    log = recordStep(log, a[0], a[1], 'lliga');
    log = recordStep(log, a[1], b[0], 'lliga');
    expect(log?.seed).toBe(12);
    expect(log?.moves).toEqual([]);
  });

  test('una partida que no comença de zero no s’enregistra', () => {
    const states = botGame(5);
    expect(startLog(states[3], 'lliure')).toBeNull();
  });

  test('una partida represa continua la gravació si lliga amb el desat', () => {
    const states = botGame(21);
    let log = startLog(states[0], 'repte');
    for (let i = 1; i <= 6; i++) log = recordStep(log, states[i - 1], states[i], 'repte');
    expect(recordingFor(log, states[6], 'repte')).toBe(log);
    // Si no lliga (una altra partida), no s'enregistra.
    expect(recordingFor(log, states[4], 'repte')).toBeNull();
  });

  test('un enregistrament malmès no es dona per bo', () => {
    const states = botGame(8);
    const log = startLog(states[0], 'lliure')!;
    expect(validLog({ ...log, moves: ['pzz'] })).toBe(false);
    expect(validLog({ ...log, v: 2 })).toBe(false);
    expect(validLog(null)).toBe(false);
  });
});

describe('historial de la TV', () => {
  test('desa les partides de la més nova a la més antiga, amb límit', () => {
    const store = memoryStore();
    const states = botGame(9);
    const base = startLog(states[0], 'lliure', '2026-12-01T00:00:00.000Z')!;
    for (let i = 0; i < TV_HISTORY_LIMIT + 3; i++) {
      addToHistory(store, { ...base, date: `2026-12-01T00:00:${String(i).padStart(2, '0')}.000Z` });
    }
    const list = loadHistory(store);
    expect(list).toHaveLength(TV_HISTORY_LIMIT);
    expect(list[0].date).toBe(`2026-12-01T00:00:${TV_HISTORY_LIMIT + 2}.000Z`);
    // La mateixa partida dues vegades només hi surt un cop.
    addToHistory(store, list[0]);
    expect(loadHistory(store)).toHaveLength(TV_HISTORY_LIMIT);
  });

  test('la gravació a mitges es desa per mode i s’esborra', () => {
    const store = memoryStore();
    const states = botGame(10);
    const log = startLog(states[0], 'dia')!;
    saveRecording(store, 'dia', log);
    expect(loadRecording(store, 'dia')).toEqual(log);
    expect(loadRecording(store, 'lliga')).toBeNull();
    saveRecording(store, 'dia', null);
    expect(loadRecording(store, 'dia')).toBeNull();
  });

  test('sense emmagatzematge no peta', () => {
    expect(loadHistory(null)).toEqual([]);
    const states = botGame(10);
    expect(() => addToHistory(null, startLog(states[0], 'lliure')!)).not.toThrow();
  });
});
