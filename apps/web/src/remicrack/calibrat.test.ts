import { describe, expect, it } from 'vitest';
import { CALIBRAT } from './calibrat';
import { ELEMENTS, TARGET_EFFECT, type ElementId } from './elements';
import { BOT_MEAN, FAMILY_FACTOR, levelParams } from './dificultat';
import { SHAPE_ORDER } from './nivells';

describe('calibratge automàtic (calibrat.ts)', () => {
  it('la mitjana de referència no baixa en pujar l’ajuda i els factors són raonables', () => {
    expect(BOT_MEAN).toBe(CALIBRAT.botMean);
    for (let i = 1; i < BOT_MEAN.length; i++) {
      expect(BOT_MEAN[i]![0]).toBeGreaterThan(BOT_MEAN[i - 1]![0]);
      expect(BOT_MEAN[i]![1]).toBeGreaterThanOrEqual(BOT_MEAN[i - 1]![1]);
    }
    for (const v of [...Object.values(CALIBRAT.familyFactor), ...Object.values(CALIBRAT.targetEffect)]) {
      // Valors positius i finits (el producte dels elements es retalla a elementsFactor).
      expect(v).toBeGreaterThan(0);
      expect(Number.isFinite(v)).toBe(true);
    }
  });

  it('un element o una forma que encara no s’ha calibrat té un factor per defecte', () => {
    for (const id of Object.keys(ELEMENTS) as ElementId[]) expect(TARGET_EFFECT[id]).toBeGreaterThan(0);
    for (const family of SHAPE_ORDER) expect(levelParams(12, 0, family).target).toBeGreaterThan(0);
    expect(Object.keys(FAMILY_FACTOR).length).toBeGreaterThan(0);
  });
});
