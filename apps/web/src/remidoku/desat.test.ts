import { describe, it, expect } from 'vitest';
import { parseStore, restoreBoard, GENERATOR_VERSION } from './desat';
import { adventureSpec, dailySpec } from './modes';
import { LEVELS, generatePuzzle, tileKey, rackIds } from './remidoku';

describe('partides a mitges', () => {
  const spec = adventureSpec(1);
  const p = generatePuzzle(LEVELS[spec.level], spec.seed);
  const [a, b, c] = p.open.map((_, i) => i).filter((i) => !p.fixed.includes(i));
  const key = tileKey(p.pool[1]);
  const play = { v: GENERATOR_VERSION, spec, placed: { [a]: 0 }, notes: { [b]: [key] }, ms: 500, moves: 1, hints: 0 };
  it('conserva una partida i descarta els modes, nivells o versions incompatibles', () => {
    const saved = parseStore(JSON.stringify({ saved: {
      aventura: play,
      relax: play,
      diari: { ...play, spec: dailySpec('2026-12-14'), v: -1 },
      mestre: { ...play, spec: { ...spec, mode: 'mestre', level: 'x' } },
    } })).saved;
    expect(saved).toEqual({ aventura: play });
    expect(restoreBoard(p, saved.aventura!)).toEqual({ placed: play.placed, notes: play.notes });
  });
  it('ignora duplicats, posicions impossibles i notes malmeses', () => {
    const restored = restoreBoard(p, {
      ...play,
      placed: { [a]: 0, [b]: 0, [c]: 999, [p.fixed[0]]: 1, 200: 2 },
      notes: { [a]: [key], [b]: [key, 'blau:22', key], [p.fixed[0]]: [key] },
    });
    expect(restored).toEqual({ placed: play.placed, notes: play.notes });
    expect(rackIds(p, restored.placed)).toHaveLength(p.pool.length - 1);
  });
});
