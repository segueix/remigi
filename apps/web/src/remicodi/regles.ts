import { CODE_LENGTH, emptyRow, guessError, tileHints, tileName, type Code, type GuessError, type Hint, type Row, type Rules } from './codi';

/*
 * La regla de deducció del RemiCodi de 15 fitxes (regles de la versió 3).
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
  /** Si la regla de deducció s'aplica (regles de la versió 3). */
  active: boolean;
  tiles: number;
  /** Les fitxes descobertes (verdes o blaves alguna vegada), de menor a major. */
  discovered: number[];
  /** La casella de cada fitxa que ha tingut marc verd. */
  greenSlot: Readonly<Record<number, number>>;
  /** Les caselles on cada fitxa ha rebut un marc blau. */
  blueSlots: Readonly<Record<number, readonly number[]>>;
  /** Les fitxes amb marc vermell: descartades. */
  absent: number[];
  /** Les fitxes que encara no s'han provat mai. */
  fresh: number[];
}

export function knowledgeOf(clues: readonly Clue[], rules: Pick<Rules, 'tiles' | 'deduction'>): Knowledge {
  const discovered = new Set<number>();
  const tried = new Set<number>();
  const absent = new Set<number>();
  const greenSlot: Record<number, number> = {};
  const blueSlots: Record<number, number[]> = {};
  for (const { guess, hints } of clues) {
    guess.forEach((id, slot) => {
      tried.add(id);
      const hint = hints[slot];
      if (hint === 'red') absent.add(id);
      else {
        discovered.add(id);
        if (hint === 'green') greenSlot[id] = slot;
        else if (!(blueSlots[id] ?? []).includes(slot)) blueSlots[id] = [...(blueSlots[id] ?? []), slot];
      }
    });
  }
  const fresh = Array.from({ length: rules.tiles }, (_, id) => id).filter((id) => !tried.has(id));
  return {
    active: rules.deduction,
    tiles: rules.tiles,
    discovered: [...discovered].sort((a, b) => a - b),
    greenSlot,
    blueSlots,
    absent: [...absent].sort((a, b) => a - b),
    fresh,
  };
}

/** Quantes descobertes cal incloure com a mínim a la fila. */
export function minDiscovered(k: Knowledge): number {
  if (!k.active) return 0;
  const n = k.discovered.length;
  if (n === 3) return k.fresh.length >= 2 ? 2 : 3;
  return n;
}

/** Es pot deixar fora una descoberta (l'excepció de les tres, si queden almenys dues fitxes noves). */
export function canOmit(k: Knowledge): boolean {
  return k.active && minDiscovered(k) < k.discovered.length;
}

export const isGreen = (k: Knowledge, id: number) => k.greenSlot[id] !== undefined;
export const isDiscovered = (k: Knowledge, id: number) => k.discovered.includes(id);

/** Una verda que no es pot treure de la fila (no es pot deixar fora cap descoberta). */
export function isLocked(k: Knowledge, id: number): boolean {
  return k.active && isGreen(k, id) && !canOmit(k);
}

/** Per què una fitxa o una fila no és legal (cap d'aquests casos gasta un intent). */
export type RuleIssue =
  | { kind: 'vermella'; id: number }
  | { kind: 'verda'; id: number; slot: number }
  | { kind: 'blava'; id: number; slot: number }
  | { kind: 'fixa'; id: number }
  | { kind: 'descobertes'; missing: number[]; min: number };

/** Es pot posar la fitxa `id` a la casella `slot`? */
export function placementIssue(k: Knowledge, id: number, slot: number): RuleIssue | null {
  if (!k.active) return null;
  if (k.absent.includes(id)) return { kind: 'vermella', id };
  const green = k.greenSlot[id];
  if (green !== undefined) return green === slot ? null : { kind: 'verda', id, slot: green };
  if ((k.blueSlots[id] ?? []).includes(slot)) return { kind: 'blava', id, slot };
  return null;
}

/** Es pot treure la fitxa `id` de la fila? Les verdes no, tret de l'excepció de les tres. */
export function removalIssue(k: Knowledge, id: number): RuleIssue | null {
  return isLocked(k, id) ? { kind: 'fixa', id } : null;
}

/**
 * Es pot deixar la fila activa així després d'una acció (tocar, arrossegar,
 * intercanviar, copiar, buidar)? Cada fitxa ha de poder anar a la seva casella
 * i les verdes que no es poden deixar fora han de continuar al seu lloc. No
 * mira si la fila és completa ni si arriba al mínim de descobertes: això es
 * comprova en validar.
 */
export function changeIssue(k: Knowledge, row: Row): RuleIssue | null {
  if (!k.active) return null;
  for (let slot = 0; slot < row.length; slot++) {
    const id = row[slot];
    if (id === null) continue;
    const issue = placementIssue(k, id, slot);
    if (issue) return issue;
  }
  for (const id of k.discovered) if (isLocked(k, id) && row[k.greenSlot[id]] !== id) return { kind: 'fixa', id };
  return null;
}

/** El primer problema d'una fila completa (o `null` si és legal). */
export function rowIssue(k: Knowledge, row: Row): RuleIssue | null {
  if (!k.active) return null;
  for (let slot = 0; slot < row.length; slot++) {
    const id = row[slot];
    if (id === null) continue;
    const issue = placementIssue(k, id, slot);
    if (issue) return issue;
  }
  const min = minDiscovered(k);
  const included = k.discovered.filter((id) => row.includes(id));
  if (included.length < min) return { kind: 'descobertes', missing: k.discovered.filter((id) => !row.includes(id)), min };
  return null;
}

/** Una fila completa legal amb aquestes pistes? */
export function isLegalRow(k: Knowledge, row: Row): boolean {
  return row.every((v) => v !== null) && new Set(row).size === row.length && rowIssue(k, row) === null;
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
  const row = emptyRow(length);
  if (!k.active) return row;
  for (const [id, slot] of Object.entries(k.greenSlot)) row[slot] = Number(id);
  return row;
}

/** Totes les verdes conegudes a la seva casella, i la resta buida (el botó ✓). */
export function greensRow(k: Knowledge, length = CODE_LENGTH): (number | null)[] {
  const row = emptyRow(length);
  for (const [id, slot] of Object.entries(k.greenSlot)) row[slot] = Number(id);
  return row;
}

/** On va una fitxa tocada al faristol sense triar casella: una verda, a la seva; la resta, a la primera casella lliure on pot anar. */
export function autoSlot(k: Knowledge, row: Row, id: number): number {
  if (k.active && isGreen(k, id)) return k.greenSlot[id];
  const free = row.map((v, i) => (v === null ? i : -1)).filter((i) => i >= 0);
  return free.find((slot) => placementIssue(k, id, slot) === null) ?? free[0] ?? -1;
}

/**
 * Una fila (copiada d'un intent antic o d'abans d'un canvi) passada per les
 * regles: es queden les fitxes que poden anar a la seva casella i les verdes
 * que no es poden deixar fora tornen al seu lloc.
 */
export function sanitizeRow(k: Knowledge, row: Row): (number | null)[] {
  if (!k.active) return [...row];
  const out = row.map((id, slot) => (id !== null && placementIssue(k, id, slot) === null ? id : null));
  for (const id of k.discovered) {
    if (!isLocked(k, id)) continue;
    const slot = k.greenSlot[id];
    out[slot] = id;
  }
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
    case 'vermella':
      return `${tileName(issue.id)}: ja ha tingut marc vermell. L’oponent no la té.`;
    case 'verda':
      return `${tileName(issue.id)} ja és verda a la casella ${issue.slot + 1}: només pot anar allà.`;
    case 'blava':
      return `${tileName(issue.id)} ja ha estat blava a la casella ${issue.slot + 1}. Prova-la en una altra casella.`;
    case 'fixa':
      return k.discovered.length === 3
        ? 'Només queda una fitxa nova: cal fer servir les tres descobertes, i les verdes es queden al seu lloc.'
        : `Amb ${k.discovered.length === 4 ? 'les quatre' : k.discovered.length === 1 ? 'una' : 'dues'} ${k.discovered.length === 1 ? 'fitxa descoberta' : 'fitxes descobertes'}, les verdes es queden al seu lloc.`;
    case 'descobertes': {
      const n = k.discovered.length;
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
  if (n === 4) return 'Fes servir les quatre descobertes i encerta’n l’ordre.';
  if (n === 3) return canOmit(k) ? 'Fes servir dues o tres descobertes i la resta, fitxes noves.' : 'Fes servir les tres descobertes i l’última fitxa nova.';
  return `Fes servir ${n === 1 ? 'la descoberta' : 'les dues descobertes'} i ${n === 1 ? 'tres fitxes noves' : 'dues fitxes noves'}.`;
}
