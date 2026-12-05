import { afterEach, describe, expect, it } from 'vitest';
import { pickVariant, setVarietySalt, variantIndex } from './variety';

describe('la varietat dels comentaris', () => {
  afterEach(() => setVarietySalt(0));

  it('la mateixa partida tria sempre les mateixes frases', () => {
    setVarietySalt(1234);
    const first = Array.from({ length: 20 }, (_, seed) => variantIndex(seed, 7));
    setVarietySalt(1234);
    expect(Array.from({ length: 20 }, (_, seed) => variantIndex(seed, 7))).toEqual(first);
  });

  it('partides diferents trien frases diferents al mateix torn', () => {
    const options = ['a', 'b', 'c', 'd', 'e', 'f'];
    const picks = new Set<string>();
    for (let salt = 0; salt < 40; salt++) {
      setVarietySalt(salt * 7919);
      picks.add(pickVariant(options, 3));
    }
    expect(picks.size).toBeGreaterThanOrEqual(5);
  });
});
