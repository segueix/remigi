import { afterEach, expect, it, vi } from 'vitest';
import { clearTimeline, STAR_GROW_MS } from './partida';
import { emptyGrid, fullMask, type ClearStep } from './remicrack';
import { ELEMENT_SFX, playClear, sfx } from './so';

const origin = { row: 1, col: 1 };
const step: ClearStep = {
  removed: [origin], matched: [origin], lines: ['r1'], dieLines: [], diceAt: [], dice: 0,
  construction: false, chain: 1, multiplier: 1, points: 0, grid: emptyGrid(),
};

afterEach(() => { vi.restoreAllMocks(); });

it('el confeti arriba a la diagonal i el gel tocat queda al tauler', () => {
  const end = { row: 4, col: 4 };
  const time = clearTimeline({
    ...step, removed: [origin, end], impacts: [{ row: 1, col: 3 }],
    bulbs: [{ pos: origin, kind: 'confeti', color: 'red', hooks: [end] }],
  }, fullMask());
  expect(time.blasts[0]?.kind).toBe('confeti');
  expect(time.clearing.get('4,4')).toBeGreaterThan(time.blasts[0]!.delay);
  expect(time.clearing.has('1,3')).toBe(false);
  expect(time.impacts.get('1,3')).toBeGreaterThan(0);
});

it('agrupa els esclats simultanis i reserva el so de l’estrella fins i tot després de quatre elements', () => {
  vi.stubGlobal('localStorage', { getItem: () => 'no' });
  try {
    const pop = vi.spyOn(sfx, 'pop');
    const star = vi.spyOn(ELEMENT_SFX, 'estrella');
    playClear({
      clearing: new Map([['1,1', 55], ['1,2', 0], ['1,3', 55]]),
      lines: [], blasts: [], burstKind: 'estrella', burstAt: 505,
    }, { ...step, events: ['neu', 'cadena', 'gel', 'molsa', 'estrella'] }, STAR_GROW_MS);
    expect(pop.mock.calls).toEqual([[0, 2], [0.055, 3]]);
    expect(star.mock.calls).toEqual([[0.505]]);
  } finally {
    vi.unstubAllGlobals();
  }
});

it('conserva els dos eixos d’una creu i agrupa raigs simultanis del mateix eix', () => {
  const ray = vi.spyOn(sfx, 'ray').mockImplementation(() => {});
  playClear({
    clearing: new Map(), blasts: [],
    lines: [
      { id: 'r3', origin: 1, delay: 120, byDie: true },
      { id: 'r1', origin: 1, delay: 0, byDie: false },
      { id: 'c1', origin: 1, delay: 0, byDie: false },
      { id: 'c2', origin: 1, delay: 30, byDie: true },
    ],
  }, step, STAR_GROW_MS);
  expect(ray.mock.calls).toEqual([[0, 'row', false], [0, 'column', false], [0.12, 'row', true]]);
});

it('el so espera el primer contacte i cada material sona una vegada', () => {
  const ice = vi.spyOn(ELEMENT_SFX, 'gel').mockImplementation(() => {});
  const chain = vi.spyOn(ELEMENT_SFX, 'cadena').mockImplementation(() => {});
  playClear({ clearing: new Map(), impacts: new Map([['1,4', 360], ['1,3', 240]]),
    blasts: [], lines: [] }, { ...step, events: ['gel', 'gel', 'cadena'] }, STAR_GROW_MS);
  expect(ice.mock.calls).toEqual([[0.24]]);
  expect(chain.mock.calls).toEqual([[0.32]]);
});
