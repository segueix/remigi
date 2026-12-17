import { describe, expect, it } from 'vitest';
import {
  DICE_COUNT, MAX_TRIES, RULES, diceCodeAt, excessAt, isCode, placeTile, seedCode, tileHints,
} from './codi';
import {
  autoSlot, canDouble, changeIssue, cluesOf, isLegalRow, isLocked, knowledgeOf, removalIssue, sanitizeRow, startRow, tileState, validationError,
} from './regles';
import {
  dailySpec, emptyStore, historyData, newPlay, parsePlay, parseResult, parseStore, randomSpec, recordResult, resultOf, secretOf, shareText,
} from './desat';

const DAY = '2026-12-20';
const rules = RULES[4];
const know = (secret: number[], ...rows: number[][]) => knowledgeOf(cluesOf(secret, rows), rules);

describe('el dau del RemiCodi', () => {
  it('reparteix una parella en un terç dels faristols, sense triples ni dues parelles', () => {
    const keys = new Set<string>();
    let paired = 0;
    expect(DICE_COUNT).toBe(49140);
    for (let i = 0; i < DICE_COUNT; i++) {
      const code = diceCodeAt(i);
      if (!isCode(code, 15, 4, true)) throw new Error('Faristol incorrecte ' + i);
      keys.add(code.join(','));
      if (new Set(code).size === 3) paired++;
    }
    expect(keys.size).toBe(DICE_COUNT);
    expect(paired).toBe(16380);
    expect(MAX_TRIES).toBe(8);
    expect(isCode([1, 1, 1, 3], 15, 4, true)).toBe(false);
    expect(isCode([1, 2, 1, 2], 15, 4, true)).toBe(false);
    expect(isCode([1, 2, 1, 3])).toBe(false);
  });

  it('les regles són les mateixes tant si la parella és al secret com si no', () => {
    for (const secret of [[0, 3, 3, 9], [0, 3, 4, 9]]) {
      const k = know(secret);
      expect(placeTile([3, null, null, null], 3, 1, true)).toEqual([3, 3, null, null]);
      expect(changeIssue(k, [3, 3, null, null])).toBeNull();
      expect(changeIssue(k, [3, 3, 3, null])).toEqual({ kind: 'limit' });
      expect(changeIssue(k, [3, 3, 5, 5])).toEqual({ kind: 'limit' });
      expect(validationError(rules, secret, [], [3, 3, 1, 2])).toBeNull();
      expect(validationError(RULES[3], secret, [], [3, 3, 1, 2])).toBe('regla');
      expect(validationError(rules, secret, [], [3, 3, 3, 2])).toBe('regla');
    }
  });

  it('primer compta les verdes, i després una sola blava per còpia restant', () => {
    const secret = [5, 11, 5, 4];
    const g = [11, 11, 0, 1];
    const hints = tileHints(secret, g);
    expect(hints).toEqual(['red', 'green', 'red', 'red']);
    expect(excessAt(g, hints, 0)).toBe(true);
    expect(excessAt(g, hints, 2)).toBe(false);
    const k = know(secret, g);
    expect(k.absent).toEqual([0, 1]);
    expect(k.discovered).toEqual([11]);
    expect(tileState(k, 11)).toBe('verda');
    expect(canDouble(k, 11)).toBe(false);
    expect(startRow(k)).toEqual([null, 11, null, null]);
    expect(isLegalRow(k, secret)).toBe(true);

    const g2 = [11, 0, 11, 1];
    expect(tileHints(secret, g2)).toEqual(['blue', 'red', 'red', 'red']);
    const blue = know(secret, g2);
    expect(tileState(blue, 11)).toBe('blava');
    expect(changeIssue(blue, [11, null, null, null])?.kind).toBe('blava');
    expect(changeIssue(blue, [null, null, 11, null])?.kind).toBe('sobrera');
    expect(canDouble(blue, 11)).toBe(false);
    expect(isLegalRow(blue, secret)).toBe(true);
    expect(know(secret, [1, 1, 0, 2]).absent).toEqual([0, 1, 2]);
  });

  it('no confon la mateixa descoberta en dues files amb una parella', () => {
    const secret = [0, 3, 3, 9];
    const k = know(secret, [3, 4, 5, 6], [7, 3, 8, 10]);
    expect(k.double).toBeNull();
    expect(k.discovered).toEqual([3]);
    expect(canDouble(k, 3)).toBe(true);
    expect(isLocked(k, 3, 1)).toBe(true);
    expect(removalIssue(k, 3, 2)).toBeNull();
    expect(autoSlot(k, startRow(k), 3)).toBe(2);
    expect(sanitizeRow(k, [3, null, 3, 4])).toEqual([null, 3, 3, null]);
    expect(isLegalRow(k, secret)).toBe(true);
  });

  it('compta les dues còpies descobertes, fins i tot si cap de les dues és verda', () => {
    const secret = [0, 3, 3, 9];
    const k = know(secret, [3, 6, 8, 3]);
    expect(k.discovered).toEqual([3, 3]);
    expect(k.double).toBe(3);
    expect(canDouble(k, 0)).toBe(false);
    expect(isLegalRow(k, [0, 3, 2, 9])).toBe(false);
    expect(isLegalRow(k, secret)).toBe(true);
    const both = know(secret, [3, 6, 8, 3], [4, 3, 3, 11]);
    expect(startRow(both)).toEqual([null, 3, 3, null]);
    expect(isLocked(both, 3, 1)).toBe(true);
    expect(isLocked(both, 3, 2)).toBe(true);
    expect(sanitizeRow(both, [3, null, null, 8])).toEqual(startRow(both));
    expect(isLegalRow(both, secret)).toBe(true);
  });

  it('amb tres descobertes permet apartar una verda i provar una segona còpia', () => {
    const secret = [0, 3, 3, 9];
    const k = know(secret, [0, 3, 4, 9]);
    expect(isLocked(k, 0, 0)).toBe(false);
    expect(isLegalRow(k, [8, 3, 3, 9])).toBe(true);
    expect(isLegalRow(k, [8, 3, 3, 10])).toBe(false);
    expect(isLegalRow(k, secret)).toBe(true);
    const full = know(secret, [0, 3, 4, 9], [8, 3, 3, 9]);
    expect(full.discovered).toEqual([0, 3, 3, 9]);
    expect(startRow(full)).toEqual(secret);
    expect(isLegalRow(full, secret)).toBe(true);
  });
});

describe('desat de les partides amb parella', () => {
  const spec = randomSpec(DAY, 2);
  const guesses = [[0, 0, 7, 8], [0, 3, 3, 10]];
  const secret = [0, 3, 3, 9];

  it('reprèn la fila i el desfer de la versió correcta sense canviar les partides antigues', () => {
    expect(spec.rules).toBe(4);
    expect(secretOf(spec)).toEqual(secret);
    const play = { ...newPlay(spec), started: true, guesses, row: secret, undo: [[0, 3, 3, null]] };
    expect(parsePlay(play)).toEqual(play);
    expect(parsePlay({ ...play, spec: { ...spec, rules: 3 } })).toBeNull();
    expect(parsePlay({ ...play, spec: { ...spec, kind: 'diari' } })).toBeNull();
    expect(parsePlay({ ...play, row: [0, 3, 3, 0] })).toBeNull();
    expect(dailySpec(DAY).rules).toBe(3);
    expect(parsePlay(newPlay(dailySpec(DAY)))).not.toBeNull();
    for (const v of [2, 3] as const) {
      const old = randomSpec(DAY, 2, v);
      expect(secretOf(old)).toEqual(seedCode(2, RULES[v].tiles));
      expect(parsePlay(newPlay(old))?.spec).toEqual(old);
    }
  });

  it('separa estadístiques i exporta el resultat amb els marcs correctes', () => {
    const won = resultOf({ ...newPlay(spec), guesses: [...guesses, secret] }, 21)!;
    expect(parseResult(won)).toEqual(won);
    expect(parseResult({ ...won, spec: { ...spec, kind: 'diari' } })).toBeNull();
    const store = parseStore(JSON.stringify(recordResult(emptyStore(), won)), DAY);
    expect(store.random).toMatchObject({ played: 1, won: 1, play: null });
    expect(store.daily).toEqual({});
    expect(historyData(store, DAY).games).toEqual([won]);
    expect(shareText(won, 4, 'url')).toContain('🟩🟥🟥🟥\n🟩🟩🟩🟥\n🟩🟩🟩🟩');
  });
});
