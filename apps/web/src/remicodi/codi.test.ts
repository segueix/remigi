import { describe, expect, it } from 'vitest';
import {
  CODE_COLORS,
  CODE_COLOR_LABELS,
  CODE_LENGTH,
  CODE_NUMBERS,
  MAX_TRIES,
  RULES,
  RULES_V3_FROM,
  TILE_COUNT,
  dailyRulesVersion,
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
  knownGreens,
  tileHints,
  guessError,
  isCode,
  placeTile,
  removeAt,
  seedCode,
  swapSlots,
  tileName,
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
  it('són 15: els 4 colors del Remigi i el lila, de l’1 al 3, agrupades per número', () => {
    expect(CODE_LENGTH).toBe(4);
    expect(MAX_TRIES).toBe(8);
    expect(CODE_NUMBERS).toBe(3);
    expect(TILE_COUNT).toBe(15);
    expect(CODE_COLORS).toEqual(['red', 'blue', 'orange', 'black', 'purple']);
    expect(CODE_COLOR_LABELS.purple).toBe('lila');
    const tiles = Array.from({ length: TILE_COUNT }, (_, i) => tileOf(i));
    expect(tiles.slice(0, 5).map((t) => t.n)).toEqual([1, 1, 1, 1, 1]);
    expect(tiles.slice(5, 10).map((t) => t.n)).toEqual([2, 2, 2, 2, 2]);
    expect(tiles.slice(10).map((t) => t.n)).toEqual([3, 3, 3, 3, 3]);
    expect(tiles.slice(10).map((t) => t.c)).toEqual(CODE_COLORS);
    expect(tiles[4]).toEqual({ c: 'purple', n: 1 });
    expect(tiles[9]).toEqual({ c: 'purple', n: 2 });
    expect(tiles[14]).toEqual({ c: 'purple', n: 3 });
    expect(new Set(tiles.map((t) => `${t.c}${t.n}`)).size).toBe(15);
    expect(tileName(12)).toBe('3 groc');
  });

  it('les identitats de les 10 fitxes d’abans no canvien: els tresos s’afegeixen al final', () => {
    // 0–4: els uns; 5–9: els dosos (com abans); 10–14: els tresos.
    expect(tileOf(0)).toEqual({ c: 'red', n: 1 });
    expect(tileOf(6)).toEqual({ c: 'blue', n: 2 });
    expect(tileOf(8)).toEqual({ c: 'black', n: 2 });
    expect(RULES[2]).toMatchObject({ tiles: 10, numbers: 2, deduction: false });
    expect(RULES[3]).toMatchObject({ tiles: TILE_COUNT, numbers: 3, deduction: true });
  });

  it('les regles de 15 fitxes arriben el mateix dia per a tothom', () => {
    const before = new Date(Date.parse(`${RULES_V3_FROM}T12:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
    expect(dailyRulesVersion(before)).toBe(2);
    expect(dailyRulesVersion(RULES_V3_FROM)).toBe(3);
    expect(dailyRulesVersion('2026-12-16')).toBe(2);
  });
});

describe('les combinacions', () => {
  it('hi ha 32.760 faristols de 4 fitxes diferents d’entre 15 (5.040 amb les 10 d’abans)', () => {
    const codes = allCodes();
    expect(codes).toHaveLength(32760);
    expect(codeCount()).toBe(32760);
    expect(codeCount(10, 4)).toBe(5040);
    expect(allCodes(10)).toHaveLength(5040);
    expect(codeCount(8, 4)).toBe(1680);
    expect(new Set(codes.map((c) => c.join())).size).toBe(32760);
    expect(codes.every((c) => isCode(c))).toBe(true);
  });

  it('l’índex i la combinació són inversos', () => {
    const wrong: number[] = [];
    allCodes().forEach((code, i) => {
      if (codeIndex(code) !== i || codeAt(i).join() !== code.join()) wrong.push(i);
    });
    expect(wrong).toEqual([]);
    allCodes(10).forEach((code, i) => expect(codeIndex(code, 10)).toBe(i));
    expect(codeAt(32760)).toEqual(codeAt(0));
    expect(codeAt(-1)).toEqual(codeAt(32759));
    expect(codeAt(5040, 10)).toEqual(codeAt(0, 10));
  });

  it('rebutja combinacions mal formades', () => {
    expect(isCode([0, 1, 2])).toBe(false);
    expect(isCode([0, 1, 2, 2])).toBe(false);
    expect(isCode([0, 1, 2, 15])).toBe(false);
    expect(isCode([0, 1, 2, 14])).toBe(true);
    expect(isCode([0, 1, 2, 10], 10)).toBe(false);
    expect(isCode([9, 4, 2, 8])).toBe(true);
    expect(isCode([0, 1, 2, 1.5])).toBe(false);
    expect(isCode('0123')).toBe(false);
    expect(isCode([7, 6, 5, 4])).toBe(true);
  });
});

describe('les pistes', () => {
  it('casos coneguts, fitxa per fitxa', () => {
    expect(tileHints([0, 1, 2, 3], [0, 1, 2, 3])).toEqual(['green', 'green', 'green', 'green']);
    expect(tileHints([0, 1, 2, 3], [3, 2, 1, 0])).toEqual(['blue', 'blue', 'blue', 'blue']);
    expect(tileHints([0, 1, 2, 3], [4, 5, 6, 7])).toEqual(['red', 'red', 'red', 'red']);
    expect(tileHints([0, 1, 2, 3], [0, 2, 5, 6])).toEqual(['green', 'blue', 'red', 'red']);
    expect(tileHints([0, 1, 2, 3], [5, 0, 2, 7])).toEqual(['red', 'blue', 'green', 'red']);
  });

  it('el recompte coincideix amb el clàssic en totes les parelles d’una mostra gran', () => {
    const codes = allCodes();
    for (let a = 0; a < codes.length; a += 173) {
      for (let b = 0; b < codes.length; b += 181) {
        expect(feedback(codes[a], codes[b])).toEqual(reference(codes[a], codes[b]));
      }
    }
  });

  it('cada pista correspon a una fitxa i sempre n’hi ha quatre', () => {
    const codes = allCodes();
    const wrong: string[] = [];
    for (let a = 0; a < codes.length; a += 131) {
      for (let b = 0; b < codes.length; b += 29) {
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

describe('les verdes conegudes (botó ✓)', () => {
  it('posa cada fitxa amb marc verd a la seva casella i deixa buides les altres', () => {
    const secret = [0, 6, 4, 8];
    expect(knownGreens(secret, [])).toEqual([null, null, null, null]);
    expect(knownGreens(secret, [[0, 4, 7, 8]])).toEqual([0, null, null, 8]);
    // Junta les verdes de tots els intents, encara que surtin en intents diferents.
    expect(knownGreens(secret, [[0, 4, 7, 8], [1, 6, 2, 3]])).toEqual([0, 6, null, 8]);
  });

  it('no diu res que els marcs no hagin dit: només hi surten fitxes amb marc verd', () => {
    const codes = allCodes();
    for (let a = 0; a < codes.length; a += 397) {
      const secret = codes[a];
      const guesses = [codes[(a * 7) % codes.length], codes[(a * 13 + 5) % codes.length]];
      const row = knownGreens(secret, guesses);
      row.forEach((id, i) => {
        const green = guesses.some((g) => g[i] === secret[i]);
        expect(id).toBe(green ? secret[i] : null);
      });
    }
  });
});

describe('el lila i altres mides', () => {
  it('el lila compta com qualsevol altre color', () => {
    expect(feedback([4, 9, 0, 1], [9, 4, 0, 2])).toEqual({ green: 1, blue: 2, red: 1 });
  });

  it('el simulador pot provar altres mides amb la seva pròpia llavor', () => {
    expect(isCode(dailyCode('2026-12-17', 8), 8)).toBe(true);
    expect(isCode(seedCode(1234, 12), 12)).toBe(true);
    expect(new Set(dailyCodeOrder(8)).size).toBe(1680);
  });
});

describe('el faristol de cada dia', () => {
  it('és determinista i igual per a tothom', () => {
    expect(dailyCode('2026-12-15')).toEqual(dailyCode('2026-12-15'));
    expect(isCode(dailyCode('2026-12-15'))).toBe(true);
    expect(isCode(dailyCode('2026-12-15', 10), 10)).toBe(true);
    expect(codeDayNumber('2026-12-15')).toBe(0);
    expect(codeDayNumber('2027-01-01')).toBe(17);
  });

  it('10 fitxes: no es repeteix en 5.040 dies seguits i dos dies seguits no s’assemblen gaire', () => {
    const order = dailyCodeOrder(10);
    expect(new Set(order).size).toBe(5040);
    const seen = new Set<string>();
    let day = '2026-12-15';
    let prev: number[] | null = null;
    const next = (d: string) => {
      const date = new Date(d + 'T12:00:00Z');
      date.setUTCDate(date.getUTCDate() + 1);
      return date.toISOString().slice(0, 10);
    };
    for (let i = 0; i < 5040; i++) {
      const code = dailyCode(day, 10);
      seen.add(code.join());
      if (prev) expect(feedback(prev, code).green).toBeLessThanOrEqual(2);
      prev = code;
      day = next(day);
    }
    expect(seen.size).toBe(5040);
    // El cicle torna a començar al cap de 5.040 dies.
    expect(dailyCode(day, 10)).toEqual(dailyCode('2026-12-15', 10));
  });

  it('15 fitxes: un ordre nou que comença el dia de les regles noves, sense repeticions', () => {
    const order = dailyCodeOrder(15);
    expect(order).toHaveLength(32760);
    expect(new Set(order).size).toBe(32760);
    expect(dailyCode(RULES_V3_FROM, 15)).toEqual(codeAt(order[0], 15));
    let close = 0;
    for (let i = 1; i < order.length; i++) if (feedback(codeAt(order[i - 1]), codeAt(order[i])).green > 2) close++;
    expect(close).toBe(0);
  });

  it('els reptes de 10 fitxes d’abans no canvien', () => {
    // Els faristols tal com els donava la versió d'abans (comprovat amb 6.000 dies i 2.000 llavors).
    expect(dailyCode('2026-12-15', 10)).toEqual([9, 2, 7, 4]);
    expect(dailyCode('2026-12-16', 10)).toEqual([4, 6, 8, 7]);
    expect(dailyCode('2026-12-17', 10)).toEqual([9, 0, 1, 2]);
    expect(dailyCode('2027-01-01', 10)).toEqual([2, 6, 3, 9]);
    expect(seedCode(42, 10)).toEqual([3, 0, 7, 1]);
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
