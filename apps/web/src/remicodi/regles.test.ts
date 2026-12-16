import { describe, expect, it } from 'vitest';
import { MAX_TRIES, RULES, allCodes, gameStatus, tileHints, type Hint } from './codi';
import {
  THREE_KNOWN_TEXT,
  autoSlot,
  canOmit,
  changeIssue,
  cluesOf,
  greensRow,
  isLegalRow,
  isLocked,
  issueText,
  knowledgeOf,
  minDiscovered,
  placementIssue,
  removalIssue,
  requirementText,
  rowIssue,
  sanitizeRow,
  startRow,
  tileState,
  validationError,
  type Clue,
} from './regles';

/*
 * Identificadors: (número − 1) · 5 + color, amb els colors vermell (V), blau
 * (B), groc (G), negre (N) i lila (L). V1 0, B1 1, G1 2, N1 3, L1 4, V2 5,
 * B2 6, G2 7, N2 8, L2 9, V3 10, B3 11, G3 12, N3 13, L3 14.
 */
const V1 = 0, B1 = 1, G1 = 2, N1 = 3, L1 = 4, V2 = 5, B2 = 6, G2 = 7, N2 = 8, L2 = 9, V3 = 10, B3 = 11, G3 = 12, N3 = 13, L3 = 14;
const v3 = RULES[3];
/** El faristol de l'especificació: V1 B2 G3 N1. */
const SECRET = [V1, B2, G3, N1];
const know = (guesses: number[][], secret = SECRET) => knowledgeOf(cluesOf(secret, guesses), v3);

describe('la regla de les fitxes descobertes', () => {
  it('0 descobertes: cap obligació', () => {
    const k = know([]);
    expect(minDiscovered(k)).toBe(0);
    expect(isLegalRow(k, [L3, N3, G3, B3])).toBe(true);
    // Amb quatre vermelles, tampoc: només queden descartades.
    const k2 = know([[L1, V2, G2, N2]]);
    expect(k2.discovered).toEqual([]);
    expect(isLegalRow(k2, [B1, G1, V3, L3])).toBe(true);
    expect(rowIssue(k2, [L1, G1, V3, L3])).toEqual({ kind: 'vermella', id: L1 });
    expect(requirementText(k2)).toBeNull();
  });

  it('1 descoberta: la descoberta i tres de noves', () => {
    const k = know([[V1, L1, V2, G2]]);
    expect(k.discovered).toEqual([V1]);
    expect(minDiscovered(k)).toBe(1);
    expect(isLegalRow(k, [V1, B1, G1, L2])).toBe(true);
    expect(rowIssue(k, [B1, G1, L2, V3])).toMatchObject({ kind: 'descobertes', missing: [V1] });
    // Una verda només pot anar a la seva casella.
    expect(rowIssue(k, [B1, V1, G1, L2])).toEqual({ kind: 'verda', id: V1, slot: 0 });
    expect(isLocked(k, V1)).toBe(true);
    expect(removalIssue(k, V1)).toEqual({ kind: 'fixa', id: V1 });
  });

  it('2 descobertes: les dues i dues de noves; les blaves no tornen on ja han estat blaves', () => {
    // L'exemple de l'especificació: B2 V1 L1 N2 dona dues blaves.
    const k = know([[B2, V1, L1, N2]]);
    expect(tileHints(SECRET, [B2, V1, L1, N2])).toEqual(['blue', 'blue', 'red', 'red']);
    expect(k.discovered).toEqual([V1, B2]);
    expect(minDiscovered(k)).toBe(2);
    expect(placementIssue(k, B2, 0)).toEqual({ kind: 'blava', id: B2, slot: 0 });
    expect(placementIssue(k, V1, 1)).toEqual({ kind: 'blava', id: V1, slot: 1 });
    expect(isLegalRow(k, [B2, V1, G3, N1])).toBe(false);
    expect(isLegalRow(k, [V1, B2, G3, N1])).toBe(true);
    expect(isLegalRow(k, [V1, B2, B3, L3])).toBe(true);
    expect(rowIssue(k, [V1, G3, N1, L3])).toMatchObject({ kind: 'descobertes', missing: [B2] });
    // Les blaves es poden treure i moure (no són verdes).
    expect(removalIssue(k, B2)).toBeNull();
  });

  it('una blava descartada en diverses caselles, i el pas de blava a verda', () => {
    const g1 = [B2, V1, L1, N2];
    const g2 = [V1, B3, B2, N3];
    expect(tileHints(SECRET, g2)).toEqual(['green', 'red', 'blue', 'red']);
    const k = know([g1, g2]);
    expect(k.blueSlots[B2]).toEqual([0, 2]);
    expect(placementIssue(k, B2, 0)?.kind).toBe('blava');
    expect(placementIssue(k, B2, 2)?.kind).toBe('blava');
    expect(placementIssue(k, B2, 1)).toBeNull();
    expect(placementIssue(k, B2, 3)).toBeNull();
    // Blava → verda: ara mana la casella verda.
    const g3 = [V1, B2, G3, L3];
    const k3 = know([g1, g2, g3]);
    expect(k3.greenSlot[B2]).toBe(1);
    expect(placementIssue(k3, B2, 3)).toEqual({ kind: 'verda', id: B2, slot: 1 });
    expect(tileState(k3, B2)).toBe('verda');
    // Continua comptant una sola vegada.
    expect(k3.discovered).toEqual([V1, B2, G3]);
  });

  it('les vermelles no es poden repetir', () => {
    const k = know([[B2, V1, L1, N2]]);
    expect(placementIssue(k, L1, 3)).toEqual({ kind: 'vermella', id: L1 });
    expect(placementIssue(k, N2, 0)).toEqual({ kind: 'vermella', id: N2 });
    expect(tileState(k, L1)).toBe('vermella');
    expect(tileState(k, G3)).toBe('nova');
    expect(tileState(k, B2)).toBe('blava');
  });

  it('3 descobertes: l’exemple de l’especificació (exploració legal i victòria)', () => {
    const g1 = [V1, B2, G3, L1];
    expect(tileHints(SECRET, g1)).toEqual(['green', 'green', 'green', 'red']);
    const k = know([g1]);
    expect(minDiscovered(k)).toBe(2);
    expect(canOmit(k)).toBe(true);
    // Les verdes es poden retirar (excepció de les tres).
    expect(isLocked(k, G3)).toBe(false);
    expect(removalIssue(k, G3)).toBeNull();
    // V1 B2 L2 N1: deixa fora el 3 groc (verd) i prova dues fitxes noves. No pot ser la solució, però és legal.
    const exploration = [V1, B2, L2, N1];
    expect(isLegalRow(k, exploration)).toBe(true);
    expect(validationError(v3, SECRET, [g1], exploration)).toBeNull();
    // També les tres i una de nova.
    expect(isLegalRow(k, [V1, B2, G3, N1])).toBe(true);
    // Una de sola no n'hi ha prou.
    expect(rowIssue(k, [V1, L2, N1, N3])).toMatchObject({ kind: 'descobertes', min: 2 });
    // La verda omesa no pot anar a una altra casella.
    expect(rowIssue(k, [V1, B2, N1, G3])).toEqual({ kind: 'verda', id: G3, slot: 2 });
    // Una fitxa nova a la casella de la verda apartada.
    expect(isLegalRow(k, [V1, B2, N3, N1])).toBe(true);

    const g2 = exploration;
    expect(tileHints(SECRET, g2)).toEqual(['green', 'green', 'red', 'green']);
    const k2 = know([g1, g2]);
    // La fitxa omesa continua descoberta: ara en són quatre i s'han de fer servir totes.
    expect(k2.discovered).toEqual([V1, N1, B2, G3]);
    expect(minDiscovered(k2)).toBe(4);
    expect(isLocked(k2, G3)).toBe(true);
    expect(validationError(v3, SECRET, [g1, g2], [V1, B2, G3, N1])).toBeNull();
    expect(gameStatus(SECRET, [g1, g2, [V1, B2, G3, N1]])).toBe('guanyada');
  });

  it('la primera vegada que en saps tres, el missatge de l’excepció', () => {
    expect(THREE_KNOWN_TEXT).toBe('Ja en saps tres. Pots deixar-ne una fora per provar dues fitxes noves.');
    const k = know([[V1, B2, G3, L1]]);
    expect(requirementText(k)).toBe('Fes servir dues o tres descobertes i la resta, fitxes noves.');
  });

  it('3 descobertes i una sola fitxa nova: cal fer servir les tres', () => {
    // Pistes construïdes a mà: totes les fitxes provades menys el 1 negre.
    const clue = (guess: number[], hints: Hint[]): Clue => ({ guess, hints });
    const clues = [
      clue([V1, B2, G3, L1], ['green', 'green', 'green', 'red']),
      clue([V2, G2, N2, L2], ['red', 'red', 'red', 'red']),
      clue([V3, B3, N3, L3], ['red', 'red', 'red', 'red']),
      clue([V1, B2, B1, G1], ['green', 'green', 'red', 'red']),
    ];
    const k = knowledgeOf(clues, v3);
    expect(k.fresh).toEqual([N1]);
    expect(minDiscovered(k)).toBe(3);
    expect(canOmit(k)).toBe(false);
    expect(isLocked(k, G3)).toBe(true);
    expect(isLegalRow(k, [V1, B2, G3, N1])).toBe(true);
    expect(rowIssue(k, [V1, B2, N1, L1])?.kind).toBe('vermella');
    expect(changeIssue(k, [V1, B2, null, null])).toEqual({ kind: 'fixa', id: G3 });
    expect(issueText(k, { kind: 'fixa', id: G3 })).toContain('Només queda una fitxa nova');
  });

  it('4 descobertes: les quatre, en l’ordre bo', () => {
    const k = know([[N1, G3, B2, V1]]);
    expect(k.discovered).toHaveLength(4);
    expect(minDiscovered(k)).toBe(4);
    expect(isLegalRow(k, [V1, B2, G3, N1])).toBe(true);
    expect(rowIssue(k, [V1, B2, G3, L3])?.kind).toBe('descobertes');
    // Cap blava no torna a la casella on ha estat blava.
    expect(rowIssue(k, [V1, G3, B2, N1])?.kind).toBe('blava');
  });
});

describe('la fila activa', () => {
  it('després de validar, la fila nova porta les verdes (també amb l’excepció de les tres)', () => {
    expect(startRow(know([[V1, L1, V2, G2]]))).toEqual([V1, null, null, null]);
    expect(startRow(know([[V1, B2, G3, L1]]))).toEqual([V1, B2, G3, null]);
    expect(greensRow(know([[V1, B2, G3, L1]]))).toEqual([V1, B2, G3, null]);
    expect(startRow(know([[B2, V1, L1, N2]]))).toEqual([null, null, null, null]);
  });

  it('tocar una fitxa: la verda va a la seva casella i la blava, a la primera on pot anar', () => {
    const k = know([[B2, V1, L1, N2]]);
    expect(autoSlot(k, [null, null, null, null], B2)).toBe(1);
    expect(autoSlot(k, [null, null, null, null], V1)).toBe(0);
    const k2 = know([[V1, L1, V2, G2]]);
    expect(autoSlot(k2, [null, B1, null, null], V1)).toBe(0);
    expect(autoSlot(k2, [V1, B1, G1, L2], N1)).toBe(-1);
  });

  it('amb una, dues o quatre descobertes les verdes no es mouen; amb tres, sí', () => {
    const k1 = know([[V1, L1, V2, G2]]);
    expect(changeIssue(k1, [null, null, null, null])).toEqual({ kind: 'fixa', id: V1 });
    expect(changeIssue(k1, [null, V1, null, null])?.kind).toBe('verda');
    expect(changeIssue(k1, [V1, B1, null, null])).toBeNull();
    const k3 = know([[V1, B2, G3, L1]]);
    expect(changeIssue(k3, [V1, B2, null, null])).toBeNull();
    expect(changeIssue(k3, [null, null, null, null])).toBeNull();
  });

  it('copiar un intent: només hi queden les fitxes que poden tornar a la seva casella', () => {
    const g1 = [B2, V1, L1, N2];
    const k = know([g1]);
    expect(sanitizeRow(k, g1)).toEqual([null, null, null, null]);
    const g2 = [V1, B2, G3, L3];
    const k2 = know([g1, g2]);
    expect(sanitizeRow(k2, g2)).toEqual([V1, B2, G3, null]);
  });

  it('en recarregar, una verda retirada amb l’excepció de les tres continua fora; sense l’excepció, torna', () => {
    const k3 = know([[V1, B2, G3, L1]]);
    expect(sanitizeRow(k3, [V1, B2, null, N1])).toEqual([V1, B2, null, N1]);
    const k1 = know([[V1, L1, V2, G2]]);
    expect(sanitizeRow(k1, [null, B1, null, null])).toEqual([V1, B1, null, null]);
  });
});

describe('validar', () => {
  /** Intents legals que no encerten, triats en ordre. */
  function misses(secret: number[], n: number): number[][] {
    const out: number[][] = [];
    for (const c of allCodes()) {
      if (out.length === n) break;
      if (c.join() !== secret.join() && isLegalRow(know(out, secret), c)) out.push(c);
    }
    return out;
  }

  it('una fila que no compleix les regles no es valida (i no gasta cap intent)', () => {
    const g1 = [V1, B2, G3, L1];
    expect(validationError(v3, SECRET, [g1], [L1, B2, G3, N1])).toBe('regla');
    expect(validationError(v3, SECRET, [g1], [V1, B2, G3, null])).toBe('incompleta');
    expect(validationError(v3, SECRET, [g1], g1)).toBe('regla');
  });

  it('es pot guanyar i perdre a la vuitena fila', () => {
    const seven = misses(SECRET, MAX_TRIES - 1);
    expect(seven).toHaveLength(7);
    expect(validationError(v3, SECRET, seven, SECRET)).toBeNull();
    expect(gameStatus(SECRET, [...seven, SECRET])).toBe('guanyada');
    const last = misses(SECRET, MAX_TRIES)[7];
    expect(validationError(v3, SECRET, seven, last)).toBeNull();
    expect(gameStatus(SECRET, [...seven, last])).toBe('perduda');
    expect(validationError(v3, SECRET, [...seven, last], SECRET)).toBe('acabada');
  });

  it('el faristol amagat sempre compleix les regles', () => {
    const codes = allCodes();
    for (let a = 0; a < codes.length; a += 1009) {
      const secret = codes[a];
      const guesses = misses(secret, 5);
      expect(isLegalRow(know(guesses, secret), secret)).toBe(true);
    }
  });

  it('amb les mateixes pistes, es pot fer el mateix sigui quin sigui el faristol', () => {
    // Dos faristols que donen les mateixes pistes al mateix intent.
    const a = [V1, B2, G3, N1];
    const b = [V1, B2, G3, B1];
    const guess = [V1, B2, G3, L1];
    expect(tileHints(a, guess)).toEqual(tileHints(b, guess));
    const differ = allCodes().filter((row) => validationError(v3, a, [guess], row) !== validationError(v3, b, [guess], row));
    expect(differ).toEqual([]);
    // I en general: la legalitat només depèn de les pistes.
    const ka = know([guess], a);
    const kb = know([guess], b);
    expect(ka).toEqual(kb);
  });

  it('les regles de 10 fitxes no tenen cap obligació', () => {
    const k = knowledgeOf(cluesOf([0, 6, 4, 8], [[0, 4, 7, 8]]), RULES[2]);
    expect(k.active).toBe(false);
    expect(isLegalRow(k, [7, 1, 2, 3])).toBe(true);
    expect(startRow(k)).toEqual([null, null, null, null]);
    expect(changeIssue(k, [null, 7, null, null])).toBeNull();
  });
});
