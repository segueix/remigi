import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { cluesOf, knowledgeOf } from '../remicodi/regles';
import { deduce, possible } from '../remicodi/pista';
import { rulesOf, secretOf } from '../remicodi/desat';
import { levelSpec as codeSpec, extraTries } from '../remicodi/series';
import crackLevels from '../remicrackdia/levels';
import { boardMoves, shapeMask } from '../remicrackdia/motor';
import { openLevel, replayLevel } from '../remicrackdia/series';
import stairs from '../remigraons/levels';
import { diceSpec as dokuSpec, puzzleFor } from '../remidoku/modes';
import { levelId as glyphId } from '../remiglific/series';
import { COUNT as BRIDGES, dailyId, levelId as bridgeId } from '../remiponts/game';
import { cells, color, conflict, COUNT, levelId as fourId, numberOf, puzzle, solutions } from '../remiquatre/game';
import caseLevels from '../remisospita/levels';
import { completions, discrepancies, generate, initialValues } from '../remisospita/puzzle';
import { DICE_BOARDS, LEVELS } from './progress';

const all = Array.from({ length: LEVELS }, (_, i) => i);
const distinct = (values: unknown[]) => new Set(values.map(v => JSON.stringify(v))).size;

// Cada joc té 140 taulers diferents, al mapa o als daus, i cap no canvia amb la data.
describe('els taulers dels mapes i dels daus', () => {
  it('els daus tenen tants taulers com els mapes', () => {
    expect(DICE_BOARDS).toBe(LEVELS);
  });

  it('RemiQuatre: només una solució i cap pista en conflicte', () => {
    const boards = all.map(i => puzzle(fourId(i)));
    expect(distinct(boards)).toBe(LEVELS);
    expect(fourId(0)).toBe(COUNT);
    for (const board of boards) {
      expect(board).toHaveLength(16);
      expect(conflict(board)).toBeNull();
      const [answer, other] = solutions(board);
      expect(other).toBeUndefined();
      expect(new Set(cells.map(i => 4 * color(answer[i]) + numberOf(answer[i]))).size).toBe(16);
    }
  });

  it('RemiPonts: setanta taulers mitjans i setanta de difícils, lluny dels diaris', () => {
    const ids = all.map(bridgeId);
    expect(distinct(ids)).toBe(LEVELS);
    expect(ids.every(id => id >= 0 && id < BRIDGES)).toBe(true);
    // El repte diari comença pel principi del banc. Hi ha marge per a anys.
    expect(dailyId('2026-12-19')).toBe(0);
    expect(Math.min(...ids)).toBeGreaterThan(365);
    expect(ids.map(id => id % 4)).toEqual(all.map(i => 1 + Math.floor(i / 70)));
  });

  it('RemiSospita: cada cas té una sola resposta', () => {
    const cases = caseLevels.map(seed => generate('nivell-' + seed));
    expect(distinct(cases)).toBe(LEVELS);
    for (const p of cases) {
      const solved = completions(p.zones, initialValues(p)).filter(b => discrepancies(b, p.sums).length === 1);
      expect(solved).toHaveLength(1);
    }
  });

  it('RemiDoku: una part són de 5 × 5 i la resta, de 6 × 6', () => {
    expect(distinct(all.map(i => dokuSpec(i).seed))).toBe(LEVELS);
    for (const i of [0, 39, 40, 139]) {
      const p = puzzleFor(dokuSpec(i));
      expect(p.size).toBe(i < 40 ? 5 : 6);
      expect(p.pool.length).toBeGreaterThan(10);
    }
  }, 30_000);

  it('RemiGlífic: cada nivell és un tauler del catàleg', () => {
    const { games } = JSON.parse(readFileSync(new URL('../remiglific/cataleg/RemiGlific-dau.json', import.meta.url), 'utf8'));
    const ids = all.map(glyphId);
    expect(distinct(ids)).toBe(LEVELS);
    expect(ids.every(id => games.some((g: { id: number }) => g.id === id))).toBe(true);
  });

  it('RemiCodi: el faristol no canvia i la segona meitat pot amagar una parella', () => {
    expect(distinct(all.map(i => codeSpec(i).seed))).toBe(LEVELS);
    expect(secretOf(codeSpec(7))).toEqual(secretOf(codeSpec(7)));
    expect([0, 69, 70, 139].map(i => rulesOf(codeSpec(i)).tiles)).toEqual([15, 15, 15, 15]);
    expect([0, 69, 70].map(i => !!rulesOf(codeSpec(i)).pair)).toEqual([false, false, true]);
    expect([4, 6, 7, 10].map(extraTries)).toEqual([0, 0, 1, 4]);
  });

  it('RemiGraons: tots els taulers són diferents i plens, amb més arribades com més grans', () => {
    expect(stairs).toHaveLength(LEVELS);
    expect(distinct(stairs.map(({ paths }) => [...paths].sort((a, b) => a[0] - b[0])))).toBe(LEVELS);
    stairs.forEach(({ paths, visible }, i) => {
      const n = i < 30 ? 5 : i < 90 ? 6 : 7;
      expect(visible).toHaveLength(n - 5);
      expect(paths.flat().sort((a, b) => a - b)).toEqual(Array.from({ length: n * n }, (_, x) => x));
      for (const p of paths) {
        expect(p).toHaveLength(n);
        expect(p.slice(1).every((x, j) => Math.abs(x % n - p[j] % n) + Math.abs(Math.floor(x / n) - Math.floor(p[j] / n)) === 1)).toBe(true);
      }
    });
  });

  it('RemiCrack: els objectius pugen i el nivell es torna a jugar igual', () => {
    expect(crackLevels).toHaveLength(LEVELS);
    expect(distinct(crackLevels.map(([seed]) => seed))).toBe(LEVELS);
    crackLevels.forEach(([, goal], i) => i && expect(goal).toBeGreaterThanOrEqual(crackLevels[i - 1][1]));
    const { game } = openLevel(3);
    const { a, b } = boardMoves(game.grid, shapeMask(game.shape))[0];
    const actions = [{ t: 'swap' as const, a, b }];
    const next = replayLevel(3, actions);
    expect(next.movesLeft).toBe(14);
    expect(openLevel(3, { actions, hints: 1, undos: 2, elapsed: 9 })).toEqual({ game: next, spent: { hints: 1, undos: 2, elapsed: 9 } });
    // Una acció que no val fa començar el nivell de nou.
    const broken = openLevel(3, { actions: [{ t: 'swap', a, b: a }], hints: 1, undos: 2, elapsed: 9 });
    expect(broken).toEqual({ game, spent: { hints: 0, undos: 0, elapsed: 0 } });
  });
});

describe('la pista del RemiCodi', () => {
  const spec = codeSpec(0), rules = rulesOf(spec), secret = secretOf(spec);
  const guess = [0, 1, 2, 3].map(slot => [...Array(rules.tiles).keys()].filter(t => t !== secret[slot])[slot]);

  it('no descarta mai el faristol amagat', () => {
    const codes = possible(cluesOf(secret, [guess]), rules);
    expect(codes).toContainEqual([...secret]);
    expect(codes.length).toBeLessThan(possible([], rules).length);
  });

  it('només depèn dels marcs visibles', () => {
    const clues = cluesOf(secret, [guess]);
    const other = possible(clues, rules).find(code => code.join() !== secret.join())!;
    expect(deduce(cluesOf(other, [guess]), rules, knowledgeOf(cluesOf(other, [guess]), rules)))
      .toBe(deduce(clues, rules, knowledgeOf(clues, rules)));
    expect(deduce([], rules, knowledgeOf([], rules))).toContain('quatre fitxes diferents');
  });
});
