import { CODE_LENGTH, emptyRow, excessAt, guessError, tileHints, validCopies, tileName, type Code, type GuessError, type Hint, type Row, type Rules } from './codi';

/*
 * La regla de deducció del RemiCodi de 15 fitxes. Amb el dau (versió 4)
 * cada còpia confirmada és una descoberta. En una mateixa fila, dos
 * encerts iguals o dues verdes en diferents caselles confirmen la parella.
 * La segona còpia es pot provar en lloc d'una fitxa nova.
 *
 * Les «fitxes descobertes» són les que han rebut un marc verd o blau en
 * alguna fila validada (cada fitxa compta una sola vegada, encara que passi de
 * blava a verda). La fila següent les ha d'incloure:
 *
 *   0 descobertes  cap d'obligatòria
 *   1              la descoberta i tres de noves
 *   2              les dues descobertes i dues de noves
 *   3              dues descobertes i dues de noves, o les tres i una de nova
 *                  (si només queda una fitxa nova, les tres i aquella)
 *   4              les quatre descobertes, en l'ordre que calgui
 *
 * Una fitxa nova és una fitxa que encara no s'ha provat; les vermelles queden
 * descartades. Una verda, si es fa servir, va a la seva casella; una blava no
 * pot tornar a cap casella on ja ha rebut un marc blau (quan es torna verda,
 * mana la casella verda).
 *
 * Tot es dedueix NOMÉS dels intents validats i dels seus marcs (`Clue`): mai
 * del faristol amagat. Una fila d'exploració legal s'accepta encara que no
 * pugui ser la solució (per exemple, si s'aparta una verda per provar una
 * fitxa nova a la seva casella). Ho fan servir la pantalla, la restauració de
 * partides, les proves i el simulador de calibratge.
 */

/** Un intent validat amb els marcs que es veuen. */
export interface Clue {
  guess: Code;
  hints: readonly Hint[];
}

/** Els intents validats amb els seus marcs: el que el jugador veu. */
export function cluesOf(secret: Code, guesses: readonly Code[]): Clue[] {
  return guesses.map((guess) => ({ guess, hints: tileHints(secret, guess) }));
}

/** El que se sap a partir de les pistes visibles. */
export interface Knowledge {
  /** Si la regla de deducció s'aplica (versions 3 i 4). */
  active: boolean;
  tiles: number;
  /** Només el dau admet una parella. */
  pair: boolean;
  /** Identitat de la parella confirmada per les pistes, si n'hi ha. */
  double: number | null;
  /** Caselles on ha sobrat una còpia d'una fitxa que sí que hi és. */
  excess: Readonly<Record<number, readonly number[]>>;
  /** Les verdes conegudes, incloses les dues còpies si escau. */
  greenRow: Row;
  /** Cada còpia descoberta, de menor a major. */
  discovered: number[];
  /** La primera casella verda coneguda de cada fitxa. */
  greenSlot: Readonly<Record<number, number>>;
  /** Les caselles on cada fitxa ha rebut un marc blau. */
  blueSlots: Readonly<Record<number, readonly number[]>>;
  /** Les fitxes sense cap còpia encertada després de provar-les. */
  absent: number[];
  /** Les fitxes que encara no s'han provat mai. */
  fresh: number[];
}

export function knowledgeOf(clues: readonly Clue[], rules: Pick<Rules, 'tiles' | 'deduction' | 'pair'>): Knowledge {
  const tried = new Set<number>();
  const known = new Set<number>();
  const absent = new Set<number>();
  const greenRow = emptyRow();
  const greenSlot: Record<number, number> = {};
  const blueSlots: Record<number, number[]> = {};
  const excess: Record<number, number[]> = {};
  let double: number | null = null;
  for (const { guess, hints } of clues) {
    // Dos encerts de files diferents poden correspondre a la mateixa còpia.
    // Només se sumen si són simultanis o si s'han fixat en dos llocs.
    const hits = new Set<number>();
    guess.forEach((id, slot) => {
      tried.add(id);
      const hint = hints[slot];
      if (hint === 'red') {
        if (rules.pair && excessAt(guess, hints, slot)) {
          if (!(excess[id] ?? []).includes(slot)) (excess[id] ??= []).push(slot);
        } else absent.add(id);
        return;
      }
      known.add(id);
      if (rules.pair && hits.has(id)) double = id;
      hits.add(id);
      if (hint === 'green') {
        if (rules.pair && greenSlot[id] !== undefined && greenSlot[id] !== slot) double = id;
        greenSlot[id] ??= slot;
        greenRow[slot] = id;
      } else if (!(blueSlots[id] ?? []).includes(slot)) (blueSlots[id] ??= []).push(slot);
    });
  }
  const discovered = [...known];
  if (double !== null) discovered.push(double);
  return {
    active: rules.deduction,
    tiles: rules.tiles,
    pair: !!rules.pair,
    double,
    excess,
    greenRow,
    discovered: discovered.sort((a, b) => a - b),
    greenSlot,
    blueSlots,
    absent: [...absent].sort((a, b) => a - b),
    fresh: Array.from({ length: rules.tiles }, (_, id) => id).filter(id => !tried.has(id)),
  };
}

/** S'admet una segona còpia segons els marcs visibles, mai segons el secret. */
export function canDouble(k: Knowledge, id: number): boolean {
  if (!k.pair || k.absent.includes(id) || k.excess[id]) return false;
  if (k.double !== null) return k.double === id;
  return k.discovered.length < CODE_LENGTH;
}

/** Quantes descobertes cal incloure com a mínim a la fila. */
export function minDiscovered(k: Knowledge): number {
  if (!k.active) return 0;
  const n = k.discovered.length;
  if (n === 3) {
    const canExplore = k.fresh.length >= 2 || (k.fresh.length === 1 && k.double === null && k.discovered.some(id => canDouble(k, id)));
    return canExplore ? 2 : 3;
  }
  return n;
}

/** Es pot deixar fora una descoberta (l'excepció de les tres). */
export function canOmit(k: Knowledge): boolean {
  return k.active && minDiscovered(k) < k.discovered.length;
}

export const isGreen = (k: Knowledge, id: number) => k.greenSlot[id] !== undefined;
export const isDiscovered = (k: Knowledge, id: number) => k.discovered.includes(id);

/** Una verda que no es pot treure de la fila (no es pot deixar fora cap descoberta). */
export function isLocked(k: Knowledge, id: number, slot = k.greenSlot[id]): boolean {
  return k.active && k.greenRow[slot] === id && !canOmit(k);
}

/** Per què una fitxa o una fila no és legal (cap d'aquests casos gasta un intent). */
export type RuleIssue =
  | { kind: 'vermella'; id: number }
  | { kind: 'limit' }
  | { kind: 'unica'; id: number }
  | { kind: 'sobrera'; id: number; slot: number }
  | { kind: 'verda'; id: number; slot: number }
  | { kind: 'blava'; id: number; slot: number }
  | { kind: 'fixa'; id: number }
  | { kind: 'descobertes'; missing: number[]; min: number };

/** Es pot posar la fitxa `id` a la casella `slot`? */
export function placementIssue(k: Knowledge, id: number, slot: number): RuleIssue | null {
  if (!k.active) return null;
  if (k.absent.includes(id)) return { kind: 'vermella', id };
  const green = k.greenSlot[id];
  if (k.greenRow[slot] === id) return null;
  if (green !== undefined && (!canDouble(k, id) || k.greenRow.filter(v => v === id).length === 2)) {
    return { kind: 'verda', id, slot: green };
  }
  if (k.excess[id]?.includes(slot)) return { kind: 'sobrera', id, slot };
  if ((k.blueSlots[id] ?? []).includes(slot)) return { kind: 'blava', id, slot };
  return null;
}

/** Es pot treure la fitxa `id` de la fila? Les verdes no, tret de l'excepció de les tres. */
export function removalIssue(k: Knowledge, id: number, slot = k.greenSlot[id]): RuleIssue | null {
  return isLocked(k, id, slot) ? { kind: 'fixa', id } : null;
}

/** Comprovacions comunes a l'edició i la validació. */
function positionIssue(k: Knowledge, row: Row): RuleIssue | null {
  if (!validCopies(row, k.pair)) return { kind: 'limit' };
  for (let slot = 0; slot < row.length; slot++) {
    const id = row[slot];
    if (id === null) continue;
    if (row.indexOf(id) !== slot && !canDouble(k, id)) return { kind: 'unica', id };
    const issue = placementIssue(k, id, slot);
    if (issue) return issue;
    // Es pot provar una segona còpia al costat de la verda. No es pot
    // traslladar la verda a una altra casella sota pretext de duplicar-la.
    const green = k.greenSlot[id];
    if (green !== undefined && k.greenRow[slot] !== id && row[green] !== id) return { kind: 'verda', id, slot: green };
  }
  return null;
}

/** En editar, la fila pot ser incompleta, però conserva les verdes fixes. */
export function changeIssue(k: Knowledge, row: Row): RuleIssue | null {
  if (!k.active) return null;
  const issue = positionIssue(k, row);
  if (issue) return issue;
  if (!canOmit(k)) {
    for (const [slot, id] of k.greenRow.entries()) {
      if (id !== null && row[slot] !== id) return { kind: 'fixa', id };
    }
  }
  return null;
}

/** Cada còpia confirmada requereix una casella diferent. */
export function rowIssue(k: Knowledge, row: Row): RuleIssue | null {
  if (!k.active) return null;
  const issue = positionIssue(k, row);
  if (issue) return issue;
  const min = minDiscovered(k);
  const remaining = [...row];
  const missing = k.discovered.filter(id => {
    const slot = remaining.indexOf(id);
    if (slot < 0) return true;
    remaining[slot] = null;
    return false;
  });
  if (k.discovered.length - missing.length < min) return { kind: 'descobertes', missing, min };
  // Quan no es pot ometre cap descoberta, es conserven totes les posicions verdes.
  if (!canOmit(k)) {
    const lost = k.greenRow.findIndex((id, slot) => id !== null && row[slot] !== id);
    if (lost >= 0) return { kind: 'fixa', id: k.greenRow[lost]! };
  }
  return null;
}

/** Una fila completa legal amb aquestes pistes? */
export function isLegalRow(k: Knowledge, row: Row): boolean {
  return row.length === CODE_LENGTH && row.every(v => v !== null && Number.isInteger(v) && v >= 0 && v < k.tiles)
    && (k.active ? rowIssue(k, row) === null : validCopies(row));
}

export type ValidationError = GuessError | 'regla';

/**
 * Per què no es pot validar la fila (o `null`): partida acabada, fila
 * incompleta, una regla de deducció o una combinació ja provada. Cap d'aquests
 * casos gasta un intent. Les regles només miren les pistes visibles.
 */
export function validationError(rules: Rules, secret: Code, guesses: readonly Code[], row: Row): ValidationError | null {
  const basic = guessError(guesses, row, secret);
  if (basic === 'acabada' || basic === 'incompleta') return basic;
  if (rowIssue(knowledgeOf(cluesOf(secret, guesses), rules), row)) return 'regla';
  return basic;
}

/* ---------- La fila activa ---------- */

/** La fila nova després de validar: les verdes conegudes a la seva casella i la resta buida. */
export function startRow(k: Knowledge, length = CODE_LENGTH): (number | null)[] {
  return k.active ? greensRow(k, length) : emptyRow(length);
}

/** Totes les verdes conegudes a la seva casella, i la resta buida (el botó ✓). */
export function greensRow(k: Knowledge, length = CODE_LENGTH): (number | null)[] {
  return Array.from({ length }, (_, slot) => k.greenRow[slot] ?? null);
}

/** En tocar el faristol, primer es recuperen les verdes que s'havien apartat. */
export function autoSlot(k: Knowledge, row: Row, id: number): number {
  if (k.active && isGreen(k, id)) {
    const missing = k.greenRow.findIndex((tile, slot) => tile === id && row[slot] !== id);
    if (missing !== -1) return missing;
    if (!k.pair) return k.greenSlot[id];
  }
  const free = row.map((v, i) => (v === null ? i : -1)).filter((i) => i >= 0);
  return free.find((slot) => placementIssue(k, id, slot) === null) ?? free[0] ?? -1;
}

/** Conserva primer les verdes i després les altres còpies que encara s'hi admeten. */
export function sanitizeRow(k: Knowledge, row: Row): (number | null)[] {
  if (!k.active) return [...row];
  const fixed = !canOmit(k);
  const out = k.greenRow.map((id, slot) => fixed || row[slot] === id ? id : null);
  row.forEach((id, slot) => {
    if (id === null || out[slot] !== null) return;
    out[slot] = id;
    if (positionIssue(k, out)) out[slot] = null;
  });
  return out;
}

/** L'estat automàtic d'una fitxa del faristol (separat de les anotacions del jugador). */
export type TileState = 'verda' | 'blava' | 'vermella' | 'nova';

export function tileState(k: Knowledge, id: number): TileState {
  if (isGreen(k, id)) return 'verda';
  if (isDiscovered(k, id)) return 'blava';
  if (k.absent.includes(id)) return 'vermella';
  return 'nova';
}

/* ---------- Missatges ---------- */

const list = (ids: readonly number[]) => {
  const names = ids.map(tileName);
  return names.length <= 1 ? names.join('') : `${names.slice(0, -1).join(', ')} i ${names[names.length - 1]}`;
};

/** Una explicació breu, per a l'espai de missatges. No diu res que les pistes no hagin dit. */
export function issueText(k: Knowledge, issue: RuleIssue): string {
  switch (issue.kind) {
    case 'limit':
      return k.pair ? 'Només pots fer una parella de fitxes iguals.' : 'No pots repetir fitxes en aquesta fila.';
    case 'unica':
      return k.excess[issue.id] ? `Només hi ha un ${tileName(issue.id)}. La segona còpia ja ha sortit vermella.` : 'Les pistes ja descarten aquesta parella.';
    case 'sobrera':
      return `El ${tileName(issue.id)} no va a la casella ${issue.slot + 1}. Allà va sobrar una còpia.`;
    case 'vermella':
      return `${tileName(issue.id)}: ja ha tingut marc vermell. L’oponent no la té.`;
    case 'verda':
      if (k.pair) return `Respecta la posició del ${tileName(issue.id)} amb marc verd.`;
      return `${tileName(issue.id)} ja és verda a la casella ${issue.slot + 1}: només pot anar allà.`;
    case 'blava':
      return `${tileName(issue.id)} ja ha estat blava a la casella ${issue.slot + 1}. Prova-la en una altra casella.`;
    case 'fixa':
      if (k.pair) return 'Les verdes fixes s’han de quedar al seu lloc.';
      return k.discovered.length === 3
        ? 'Només queda una fitxa nova: cal fer servir les tres descobertes, i les verdes es queden al seu lloc.'
        : `Amb ${k.discovered.length === 4 ? 'les quatre' : k.discovered.length === 1 ? 'una' : 'dues'} ${k.discovered.length === 1 ? 'fitxa descoberta' : 'fitxes descobertes'}, les verdes es queden al seu lloc.`;
    case 'descobertes': {
      const n = k.discovered.length;
      if (k.pair) return canOmit(k) ? 'Inclou almenys dues de les tres fitxes descobertes.' : `Et falten fitxes descobertes (${list(issue.missing)}).`;
      if (n === 4) return `Cal fer servir les quatre fitxes descobertes (${list(k.discovered)}) i encertar-ne l’ordre.`;
      if (n === 3 && issue.min === 2) return `Cal fer servir com a mínim dues de les tres fitxes descobertes (${list(k.discovered)}).`;
      if (n === 3) return `Només queda una fitxa nova: cal fer servir les tres descobertes (${list(k.discovered)}) i aquella fitxa.`;
      return `Cal fer servir ${n === 1 ? 'la fitxa descoberta' : 'les fitxes descobertes'}: ${list(issue.missing)}.`;
    }
  }
}

/** El missatge de la primera vegada que se'n descobreixen tres. */
export const THREE_KNOWN_TEXT = 'Ja en saps tres. Pots deixar-ne una fora per provar dues fitxes noves.';

/** Què demana la fila activa, en poques paraules (per al missatge d'estat). */
export function requirementText(k: Knowledge): string | null {
  if (!k.active) return null;
  const n = k.discovered.length;
  if (n === 0) return null;
  if (k.pair) {
    if (k.double !== null) return `Parella confirmada de ${tileName(k.double)}. ${canOmit(k) ? 'Pots apartar una descoberta.' : 'Inclou les dues còpies.'}`;
    if (n === 3) return canOmit(k) ? 'Pots apartar una descoberta per fer dues proves.' : 'Inclou les tres descobertes. Et falta una fitxa.';
    if (n < 3) return n === 1 ? 'Inclou la fitxa descoberta.' : 'Inclou les dues fitxes descobertes.';
  }
  if (n === 4) return 'Fes servir les quatre descobertes i encerta’n l’ordre.';
  if (n === 3) return canOmit(k) ? 'Fes servir dues o tres descobertes i la resta, fitxes noves.' : 'Fes servir les tres descobertes i l’última fitxa nova.';
  return `Fes servir ${n === 1 ? 'la descoberta' : 'les dues descobertes'} i ${n === 1 ? 'tres fitxes noves' : 'dues fitxes noves'}.`;
}
