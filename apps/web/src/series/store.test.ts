import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { dayStreak } from '../state/playerProgress';
import { createDice, createSeries, starsFor, type Effort } from './progress';
import { circuitIds, circuits, circuitStore, LEVELS, onAdvance, raiseReached, readReached, recordFinish } from './store';

const data = new Map<string, string>();
beforeEach(() => vi.stubGlobal('localStorage', { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => data.set(k, v) }));
afterEach(() => { data.clear(); vi.unstubAllGlobals(); });

const finish = { day: '2026-12-31', level: 0, seconds: 61, hints: 0, tiles: 18 };
const { readProgress, saveProgress } = circuitStore('remivent');

it('compta una ratxa per dates, conserva el millor resultat i permet veure les repeticions', () => {
  data.set('remigi:remivent:progres:v2', '{');
  const progress = readProgress();
  recordFinish(progress, finish);
  recordFinish(progress, { ...finish, seconds: 25, hints: 1 });
  recordFinish(progress, { ...finish, day: '2027-01-01', level: 1 });
  saveProgress(progress);
  const loaded = readProgress();
  expect(loaded.best[0]).toEqual(finish);
  expect(loaded.recent.map(r => r.seconds)).toEqual([61, 25, 61]);
  expect(loaded.days).toEqual(['2026-12-31', '2027-01-01']);
  expect(dayStreak(loaded.days, '2027-01-02')).toEqual({ current: 2, best: 2 });
  expect(dayStreak(loaded.days, '2027-01-03')).toEqual({ current: 0, best: 2 });
});

describe('el pas de les sèries al mapa', () => {
  /** El desat d’un joc amb uns quants nivells fets, que podien no ser seguits. */
  const old = (levels: number[]) => JSON.stringify({ current: 9, started: true, days: [finish.day],
    best: Object.fromEntries(levels.map(level => [level, { ...finish, level }])), recent: [finish] });

  it('tothom continua després de tants nivells com n’havia fet, amb els resultats i la ratxa', () => {
    data.set('remigi:remivent:progres:v1', old([0, 1, 2, 4]));
    expect(readProgress()).toMatchObject({ reached: 4, current: 4, started: false, days: [finish.day], recent: [finish] });
    expect(Object.keys(readProgress().best)).toHaveLength(4);
    // El RemiGraons en tenia 60 i el Togans, 176.
    data.set('remigi:remigraons:progres:v1', old([...Array(60).keys()]));
    expect(circuitStore('remigraons').readProgress()).toMatchObject({ reached: 60, current: 60 });
    data.set('remigi:togans:progres:v3', old([...Array(176).keys()]));
    expect(circuitStore('togans').readProgress()).toMatchObject({ reached: LEVELS, current: LEVELS - 1 });
  });

  it('conserva el so i descarta les partides a mitges, que eren d’altres taulers', () => {
    const play = { hints: 0, undos: 0, elapsed: 5 };
    data.set('remigi:remivent:v1', JSON.stringify({ sound: false, plays: { 0: play }, stars: { 0: 3 } }));
    const series = createSeries<Effort>('remivent', () => true);
    expect(series.loadStore()).toEqual({ sound: false, plays: {} });
    series.saveStore({ sound: true, plays: { 1: play } });
    expect(series.loadStore()).toEqual({ sound: true, plays: { 1: play } });
  });
});

it('ignora els desats malmesos i les partides que no tenen la forma del joc', () => {
  const dice = createDice<Effort & { route: number[] }>('remicolles', play => Array.isArray(play.route));
  data.set(dice.STORE_KEY, '{');
  expect(dice.loadStore()).toEqual({ sound: true, plays: {} });
  const play = { route: [1], hints: 0, undos: 0, elapsed: 5 };
  data.set(dice.STORE_KEY, JSON.stringify({ sound: false, plays: { 0: play, 1: null, 2: { ...play, route: 'x' }, 3: { ...play, hints: -1 } } }));
  expect(dice.loadStore()).toEqual({ sound: false, plays: { 0: play } });
  data.set('remigi:remivent:progres:v2', JSON.stringify({ reached: 999, current: 400, best: { 0: { level: 'x' } }, recent: [null], days: [3] }));
  expect(readProgress()).toEqual({ best: {}, days: [], recent: [], reached: LEVELS, current: 0, started: false });
});

it('dona les estrelles per no fer servir pistes ni tornar enrere', () => {
  expect([[0, 0], [1, 0], [0, 2], [3, 3]].map(([hints, undos]) => starsFor({ hints, undos }))).toEqual([3, 2, 2, 1]);
});

it('un altre dispositiu pot fer avançar el mapa, però mai recular', () => {
  const heard: string[] = [];
  const stop = onAdvance(id => heard.push(id));
  expect(readReached()).toEqual({});
  expect(raiseReached('remivent', 12)).toBe(true);
  expect(readProgress()).toMatchObject({ reached: 12, current: 12, started: false });
  for (const value of [12, 3, -1, 1.5, '40', null, undefined]) expect(raiseReached('remivent', value)).toBe(false);
  expect(raiseReached('togans', 5000)).toBe(true);
  expect(readReached()).toEqual({ remivent: 12, togans: LEVELS });
  expect(heard).toEqual(['remivent', 'togans']);
  stop();
});

it('cada circuit desa en un lloc propi, amb una versió nova', () => {
  const keys = circuitIds.map(id => circuitStore(id).STORE_KEY);
  expect(new Set(keys).size).toBe(circuitIds.length);
  for (const circuit of Object.values(circuits)) {
    // Els jocs que van néixer amb el mapa no tenen cap desat d’abans.
    if ('previous' in circuit) expect(circuit.version).not.toBe(circuit.previous.version);
  }
});
