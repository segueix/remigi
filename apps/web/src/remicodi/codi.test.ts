import { describe, expect, it } from 'vitest';
import {
  CODE_COLORS,
  allCodes,
  codeAt,
  codeCount,
  codeDayNumber,
  codeIndex,
  codeScore,
  cycleMark,
  dailyCode,
  dailyCodeOrder,
  feedback,
  formatDuration,
  gameStatus,
  tileHints,
  TILE_OPTIONS,
  guessError,
  isCode,
  placeTile,
  removeAt,
  seedCode,
  swapSlots,
  tileOf,
} from './codi';

/** Recompte de referència, a la manera del Mastermind clàssic (amb multiconjunts). */
function reference(secret: readonly number[], guess: readonly number[]) {
  let green = 0;
  const rest = new Map<number, number>();
  const pending: number[] = [];
  guess.forEach((g, i) => {
    if (g === secret[i]) green++;
    else {
      rest.set(secret[i], (rest.get(secret[i]) ?? 0) + 1);
      pending.push(g);
    }
  });
  let blue = 0;
  for (const g of pending) {
    const n = rest.get(g) ?? 0;
    if (n > 0) {
      blue++;
      rest.set(g, n - 1);
    }
  }
  return { green, blue, red: guess.length - green - blue };
}

describe('les fitxes', () => {
  it('són els 4 colors del Remigi amb l’1 i el 2, agrupades per número', () => {
    const tiles = Array.from({ length: 8 }, (_, i) => tileOf(i));
    expect(tiles.slice(0, 4).map((t) => t.n)).toEqual([1, 1, 1, 1]);
    expect(tiles.slice(4).map((t) => t.n)).toEqual([2, 2, 2, 2]);
    expect(tiles.slice(0, 4).map((t) => t.c)).toEqual(CODE_COLORS);
    expect(new Set(tiles.map((t) => `${t.c}${t.n}`)).size).toBe(8);
  });
});

describe('les combinacions', () => {
  it('hi ha 1.680 faristols de 4 fitxes diferents d’entre 8 (i 11.880 amb 12)', () => {
    const codes = allCodes();
    expect(codes).toHaveLength(1680);
    expect(codeCount()).toBe(1680);
    expect(codeCount(12, 4)).toBe(11880);
    expect(new Set(codes.map((c) => c.join())).size).toBe(1680);
    expect(codes.every((c) => isCode(c))).toBe(true);
  });

  it('l’índex i la combinació són inversos', () => {
    allCodes().forEach((code, i) => {
      expect(codeIndex(code)).toBe(i);
      expect(codeAt(i)).toEqual(code);
    });
    expect(codeAt(1680)).toEqual(codeAt(0));
    expect(codeAt(-1)).toEqual(codeAt(1679));
  });

  it('rebutja combinacions mal formades', () => {
    expect(isCode([0, 1, 2])).toBe(false);
    expect(isCode([0, 1, 2, 2])).toBe(false);
    expect(isCode([0, 1, 2, 8])).toBe(false);
    expect(isCode([0, 1, 2, 1.5])).toBe(false);
    expect(isCode('0123')).toBe(false);
    expect(isCode([7, 6, 5, 4])).toBe(true);
  });
});

describe('els marcs de les fitxes', () => {
  it('casos coneguts, fitxa per fitxa', () => {
    expect(tileHints([0, 1, 2, 3], [0, 1, 2, 3])).toEqual(['green', 'green', 'green', 'green']);
    expect(tileHints([0, 1, 2, 3], [3, 2, 1, 0])).toEqual(['blue', 'blue', 'blue', 'blue']);
    expect(tileHints([0, 1, 2, 3], [4, 5, 6, 7])).toEqual(['red', 'red', 'red', 'red']);
    expect(tileHints([0, 1, 2, 3], [0, 2, 5, 6])).toEqual(['green', 'blue', 'red', 'red']);
    expect(tileHints([0, 1, 2, 3], [5, 0, 2, 7])).toEqual(['red', 'blue', 'green', 'red']);
  });

  it('el recompte coincideix amb el clàssic en totes les parelles d’una mostra gran', () => {
    const codes = allCodes();
    for (let a = 0; a < codes.length; a += 7) {
      for (let b = 0; b < codes.length; b += 11) {
        expect(feedback(codes[a], codes[b])).toEqual(reference(codes[a], codes[b]));
      }
    }
  });

  it('cada marc correspon a la fitxa del seu lloc i sempre n’hi ha quatre', () => {
    const codes = allCodes();
    const wrong: string[] = [];
    for (let a = 0; a < codes.length; a += 13) {
      for (let b = 0; b < codes.length; b += 3) {
        const secret = codes[a];
        const guess = codes[b];
        const hints = tileHints(secret, guess);
        const f = feedback(secret, guess);
        const right =
          hints.length === 4 &&
          hints.every((h, i) =>
            h === 'green' ? secret[i] === guess[i] : h === 'blue' ? secret.includes(guess[i]) && secret[i] !== guess[i] : !secret.includes(guess[i]),
          ) &&
          f.green + f.blue + f.red === 4 &&
          !(f.green === 3 && f.blue === 1);
        // Un sol expect al final: la comprovació recorre desenes de milers de parelles.
        if (!right) wrong.push(`${secret} / ${guess}`);
      }
    }
    expect(wrong).toEqual([]);
  });
});

describe('les tres mides del joc', () => {
  it('10 fitxes afegeixen el 3 vermell i el 3 blau; 12, els quatre 3', () => {
    expect(TILE_OPTIONS).toEqual([8, 10, 12]);
    expect([8, 9].map(tileOf)).toEqual([{ c: 'red', n: 3 }, { c: 'blue', n: 3 }]);
    expect([10, 11].map(tileOf)).toEqual([{ c: 'orange', n: 3 }, { c: 'black', n: 3 }]);
    expect(codeCount(10)).toBe(5040);
  });

  it('cada mida té el seu faristol del dia, vàlid i determinista; el de 8 no canvia', () => {
    for (const tiles of TILE_OPTIONS) {
      const code = dailyCode('2026-12-16', tiles);
      expect(isCode(code, tiles)).toBe(true);
      expect(dailyCode('2026-12-16', tiles)).toEqual(code);
      expect(isCode(seedCode(1234, tiles), tiles)).toBe(true);
    }
    expect(dailyCode('2026-12-16', 8)).toEqual(dailyCode('2026-12-16'));
    expect(new Set(dailyCodeOrder(12)).size).toBe(11_880);
  });
});

describe('el faristol de cada dia', () => {
  it('és determinista i igual per a tothom', () => {
    expect(dailyCode('2026-12-15')).toEqual(dailyCode('2026-12-15'));
    expect(isCode(dailyCode('2026-12-15'))).toBe(true);
    expect(codeDayNumber('2026-12-15')).toBe(0);
    expect(codeDayNumber('2027-01-01')).toBe(17);
  });

  it('no es repeteix en 1.680 dies seguits i dos dies seguits no s’assemblen gaire', () => {
    const order = dailyCodeOrder();
    expect(new Set(order).size).toBe(1680);
    const seen = new Set<string>();
    let day = '2026-12-15';
    let prev: number[] | null = null;
    const next = (d: string) => {
      const date = new Date(d + 'T12:00:00Z');
      date.setUTCDate(date.getUTCDate() + 1);
      return date.toISOString().slice(0, 10);
    };
    for (let i = 0; i < 1680; i++) {
      const code = dailyCode(day);
      seen.add(code.join());
      if (prev) expect(feedback(prev, code).green).toBeLessThanOrEqual(2);
      prev = code;
      day = next(day);
    }
    expect(seen.size).toBe(1680);
    // El cicle torna a començar al cap de 1.680 dies.
    expect(dailyCode(day)).toEqual(dailyCode('2026-12-15'));
  });

  it('les llavors donen faristols vàlids i diferents', () => {
    const codes = new Set<string>();
    for (let seed = 0; seed < 300; seed++) {
      const code = seedCode(seed);
      expect(isCode(code)).toBe(true);
      codes.add(code.join());
    }
    expect(codes.size).toBeGreaterThan(250);
    expect(seedCode(42)).toEqual(seedCode(42));
  });
});

describe('la fila activa', () => {
  it('posa a la primera casella lliure o a la triada', () => {
    let row = placeTile([null, null, null, null], 5);
    expect(row).toEqual([5, null, null, null]);
    row = placeTile(row, 2, 3);
    expect(row).toEqual([5, null, null, 2]);
    row = placeTile(row, 1);
    expect(row).toEqual([5, 1, null, 2]);
  });

  it('a una casella plena, la fitxa d’abans torna al faristol; si ja hi era, es mouen', () => {
    expect(placeTile([5, 1, null, 2], 7, 1)).toEqual([5, 7, null, 2]);
    expect(placeTile([5, 1, null, 2], 5, 3)).toEqual([2, 1, null, 5]);
    expect(placeTile([5, 1, null, 2], 5, 2)).toEqual([null, 1, 5, 2]);
    expect(placeTile([0, 1, 2, 3], 4)).toEqual([0, 1, 2, 3]);
  });

  it('retira i intercanvia', () => {
    expect(removeAt([0, 1, 2, 3], 2)).toEqual([0, 1, null, 3]);
    expect(swapSlots([0, 1, null, 3], 0, 2)).toEqual([null, 1, 0, 3]);
  });
});

describe('validar', () => {
  const secret = [0, 1, 2, 3];
  it('no deixa validar una fila incompleta ni una combinació ja provada', () => {
    expect(guessError([], [0, 1, null, 3], secret)).toBe('incompleta');
    expect(guessError([[4, 5, 6, 7]], [4, 5, 6, 7], secret)).toBe('repetida');
    expect(guessError([[4, 5, 6, 7]], [4, 5, 7, 6], secret)).toBeNull();
  });

  it('s’acaba amb quatre verdes o amb el vuitè intent', () => {
    expect(gameStatus(secret, [[0, 1, 2, 3]])).toBe('guanyada');
    const wrong = allCodes().filter((c) => c.join() !== secret.join()).slice(0, 8);
    expect(gameStatus(secret, wrong.slice(0, 7))).toBe('jugant');
    expect(gameStatus(secret, wrong)).toBe('perduda');
    expect(guessError(wrong, [0, 1, 2, 3], secret)).toBe('acabada');
    expect(guessError([[0, 1, 2, 3]], [4, 5, 6, 7], secret)).toBe('acabada');
  });
});

describe('les anotacions', () => {
  it('fan el cicle descartada → probable → sense marca', () => {
    let marks = cycleMark({}, 3);
    expect(marks).toEqual({ 3: 'no' });
    marks = cycleMark(marks, 3);
    expect(marks).toEqual({ 3: 'si' });
    marks = cycleMark(marks, 3);
    expect(marks).toEqual({});
  });
});

describe('la puntuació', () => {
  it('menys intents sempre passa davant, i amb els mateixos, menys temps', () => {
    expect(codeScore(4, 86_399)).toBeGreaterThan(codeScore(5, 1));
    expect(codeScore(4, 60)).toBeGreaterThan(codeScore(4, 61));
    expect(codeScore(1, 1)).toBe(799_999);
  });

  it('el temps es llegeix en minuts i segons', () => {
    expect(formatDuration(102)).toBe('1 min 42 s');
    expect(formatDuration(58)).toBe('58 s');
  });
});
