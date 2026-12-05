import { describe, expect, it } from 'vitest';
import { starEntry, starRanking } from '../cloud/ranking';
import { badgeLine, recordLine, starsLine } from './jeroglifics';
import {
  EMPTY_STARS,
  STARS_KEY,
  badgesOf,
  loadStars,
  mergeStars,
  parseStars,
  recordPuzzle,
  saveStars,
  starText,
  starsFor,
  type StarState,
} from './stars';

function memoryStore() {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  };
}

describe('estrelles dels jeroglífics de la TV', () => {
  it('3 sense pistes, 2 amb una, 1 amb les dues i 0 si no es resol', () => {
    expect(starsFor('resolt', 0)).toBe(3);
    expect(starsFor('resolt', 1)).toBe(2);
    expect(starsFor('resolt', 2)).toBe(1);
    expect(starsFor('resolt', 5)).toBe(1);
    expect(starsFor('curt', 0)).toBe(0);
    expect(starsFor('ensenyat', 0)).toBe(0);
    expect(starsFor('abandonat', 0)).toBe(0);
  });

  it('el «Ho veus?» dona 2 sense la pista, 1 amb la pista i 0 si no es resol', () => {
    expect(starsFor('resolt', 0, 'repte')).toBe(2);
    expect(starsFor('resolt', 1, 'repte')).toBe(1);
    expect(starsFor('ensenyat', 0, 'repte')).toBe(0);
    // Un «Ho veus?» de 2 estrelles no trenca la ratxa (ni la fa créixer); amb 1, la trenca.
    const ratxa: StarState = { stars: 6, puzzles: 2, perfect: 2, streak: 2, bestStreak: 2 };
    expect(recordPuzzle(ratxa, 2, 2).state).toEqual({ stars: 8, puzzles: 3, perfect: 2, streak: 2, bestStreak: 2 });
    expect(recordPuzzle(ratxa, 1, 2).state.streak).toBe(0);
    // I la classificació sempre accepta el compte: perfect * 3 <= stars.
    const first = recordPuzzle(EMPTY_STARS, 2, 2).state;
    expect(first.perfect * 3).toBeLessThanOrEqual(first.stars);
    expect(starsLine(2)).toMatchObject({ text: expect.stringMatching(/dues estrelles/i), reuseAudio: true });
    expect(starsLine(1).text).toMatch(/una estrella/i);
    expect(starText(1, 2)).toBe('★☆');
  });

  it('suma estrelles i porta la ratxa de perfectes, que es trenca amb qualsevol altre resultat', () => {
    let state: StarState = EMPTY_STARS;
    for (const earned of [3, 3, 2, 3]) state = recordPuzzle(state, earned).state;
    expect(state).toEqual({ stars: 11, puzzles: 4, perfect: 3, streak: 1, bestStreak: 2 });
  });

  it('celebra el rècord quan la ratxa supera la millor (a partir de 2 perfectes)', () => {
    let result = recordPuzzle(EMPTY_STARS, 3);
    expect(result.newRecord).toBe(false); // un sol perfecte encara no és cap ratxa
    result = recordPuzzle(result.state, 3);
    expect(result.newRecord).toBe(true);
    let state = recordPuzzle(result.state, 0).state;
    state = recordPuzzle(state, 3).state;
    result = recordPuzzle(state, 3);
    expect(result.newRecord).toBe(false); // empata, no supera
    result = recordPuzzle(result.state, 3);
    expect(result.newRecord).toBe(true);
    expect(result.state.bestStreak).toBe(3);
  });

  it('dona insígnies als 5, 10 i 25 perfectes', () => {
    let state: StarState = EMPTY_STARS;
    const badges: number[] = [];
    for (let i = 0; i < 25; i++) {
      const result = recordPuzzle(state, 3);
      if (result.badge !== null) badges.push(result.badge);
      state = result.state;
    }
    expect(badges).toEqual([5, 10, 25]);
    expect(badgesOf(state)).toEqual([5, 10, 25]);
    expect(badgesOf({ ...state, perfect: 9 })).toEqual([5]);
  });

  it('es desa i es llegeix, i el que no té forma no fa mal', () => {
    const store = memoryStore();
    expect(loadStars(store)).toEqual(EMPTY_STARS);
    const state = recordPuzzle(EMPTY_STARS, 3).state;
    saveStars(store, state);
    expect(loadStars(store)).toEqual(state);
    store.setItem(STARS_KEY, '{trencat');
    expect(loadStars(store)).toEqual(EMPTY_STARS);
    expect(parseStars({ stars: -1, perfect: 'x', streak: 4 })).toEqual({ ...EMPTY_STARS, streak: 4, bestStreak: 4 });
  });

  it('pinta les estrelles d’un jeroglífic', () => {
    expect(starText(3)).toBe('★★★');
    expect(starText(1)).toBe('★☆☆');
    expect(starText(0)).toBe('☆☆☆');
  });

  it('en Grau diu les estrelles i el rècord; l’Èlia, les insígnies', () => {
    expect(starsLine(3).text).toMatch(/tres estrelles/i);
    expect(starsLine(2).text).toMatch(/dues estrelles/i);
    expect(starsLine(1).text).toMatch(/una estrella/i);
    expect(starsLine(0).text).toMatch(/cap estrella|no hi ha estrelles/i);
    expect(recordLine(4)).toMatchObject({ speaker: 'grau' });
    expect(recordLine(4).text).toMatch(/4/);
    expect(badgeLine(10)).toMatchObject({ speaker: 'elia' });
    expect(badgeLine(10).text).toMatch(/10/);
  });
});

describe('classificació d’estrelles', () => {
  const row = (id: string, stars: number, perfect = 0) => ({
    id,
    data: { alias: id, stars, perfect, bestStreak: 0 },
  });

  it('ordena per estrelles (i perfectes), treu els que no en tenen i les files sense forma', () => {
    const rows = starRanking([row('a', 4), row('b', 9, 1), row('c', 9, 3), row('d', 0), { id: 'e', data: { alias: 3 } }], 'a');
    expect(rows.map((r) => r.id)).toEqual(['c', 'b', 'a']);
    expect(rows.map((r) => r.place)).toEqual([1, 1, 3]);
    expect(rows[2].you).toBe(true);
  });

  it('si no hi ets però tens estrelles, la teva fila va a sota', () => {
    const mine = starEntry({ stars: 2, perfect: 0, bestStreak: 0 }, '  Marta  ');
    expect(mine.alias).toBe('Marta');
    const rows = starRanking([row('a', 30), row('b', 20)], 'jo', mine);
    expect(rows.at(-1)).toMatchObject({ id: 'jo', you: true, gap: true, place: 0 });
    expect(starRanking([row('a', 30)], 'jo', { ...mine, stars: 0 })).toHaveLength(1);
  });
});

describe('estrelles del compte', () => {
  it('ajunta aparell i compte quedant-se el més alt, sense rebaixar mai', () => {
    const local = { stars: 3, puzzles: 1, perfect: 1, streak: 1, bestStreak: 1 };
    expect(mergeStars(local, null)).toBe(local);
    expect(mergeStars(local, { stars: 100, perfect: 20, bestStreak: 6 })).toEqual({
      stars: 100,
      puzzles: 20,
      perfect: 20,
      streak: 1,
      bestStreak: 6,
    });
    expect(mergeStars({ ...local, stars: 50, perfect: 10, puzzles: 30 }, { stars: 9, perfect: 3, bestStreak: 0 })).toMatchObject({
      stars: 50,
      puzzles: 30,
      perfect: 10,
    });
  });
});
