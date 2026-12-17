import { createRng, shuffleInPlace, type TileColor } from '@remigi/core';

/*
 * El motor del RemiCodi: endevinar el faristol de l'oponent.
 *
 * Al repte diari, l'oponent amaga 4 fitxes ordenades d'entre 15 (els quatre colors del
 * Remigi i el lila, de l'1 al 3), sense repetir-ne cap:
 * 15 · 14 · 13 · 12 = 32.760 faristols possibles. En validar un intent, cada
 * fitxa rep un marc: verd si és al seu lloc, blau si l'oponent la té en un
 * altre lloc i vermell si no la té. Amb les regles de 15 fitxes, les fitxes
 * descobertes (verdes o blaves) s'han de tornar a jugar: vegeu `regles.ts`.
 *
 * Les regles tenen versió (`RulesVersion`): la 2 (10 fitxes, sense
 * obligacions) és la dels reptes fins al dia abans de `RULES_V3_FROM`, i la 3
 * (15 fitxes i la regla de deducció), la d'aquell dia endavant. Una partida
 * del dau amb la versió 4 admet una sola parella opcional. Cada partida
 * porta sempre la versió amb què es va començar i no es reinterpreta mai.
 *
 * Tot és pur i sense navegador: el fan servir la pantalla, les proves i el
 * simulador de calibratge (`tools/remicodi-calibratge.ts`), que no va al
 * paquet del jugador. Els paràmetres (fitxes, llargada) són explícits perquè
 * el simulador pugui comparar-hi altres configuracions.
 */

/** Fitxes amagades al faristol de l'oponent. */
export const CODE_LENGTH = 4;
/** Intents per partida. */
export const MAX_TRIES = 8;
/** Els colors del RemiCodi: els quatre del Remigi i el lila. */
export type CodeColor = TileColor | 'purple';
/** Ordre dels colors al faristol del jugador (el dels colors del Remigi i, al final, el lila). */
export const CODE_COLORS: readonly CodeColor[] = ['red', 'blue', 'orange', 'black', 'purple'];
/** El nom de cada color, per als lectors de pantalla. */
export const CODE_COLOR_LABELS: Record<CodeColor, string> = { red: 'vermell', blue: 'blau', orange: 'groc', black: 'negre', purple: 'lila' };
/** Números de cada color: de l'1 al 3. */
export const CODE_NUMBERS = 3;
/** Fitxes diferents del joc: 5 colors × 3 números. */
export const TILE_COUNT = CODE_COLORS.length * CODE_NUMBERS;

/* ---------- Les versions de les regles ---------- */

export type DailyRulesVersion = 2 | 3;
export type RulesVersion = DailyRulesVersion | 4;

export interface Rules {
  version: RulesVersion;
  /** Números de cada color. */
  numbers: number;
  /** Fitxes diferents (5 colors × `numbers`). */
  tiles: number;
  /** Les fitxes descobertes s'han de tornar a jugar (`regles.ts`). */
  deduction: boolean;
  /** Permet dues còpies d'una sola fitxa, tant al secret com als intents. */
  pair?: boolean;
}

/** Les regles de cada versió: la 2, de 10 fitxes i sense obligacions; la 3, de 15 i amb la regla de deducció. */
export const RULES: Readonly<Record<RulesVersion, Rules>> = {
  2: { version: 2, numbers: 2, tiles: CODE_COLORS.length * 2, deduction: false },
  3: { version: 3, numbers: CODE_NUMBERS, tiles: TILE_COUNT, deduction: true },
  4: { version: 4, numbers: CODE_NUMBERS, tiles: TILE_COUNT, deduction: true, pair: true },
};
/** Versió del repte diari. El dau té una versió independent. */
export const CURRENT_RULES: DailyRulesVersion = 3;

/**
 * El primer dia del repte amb les regles de 15 fitxes (data de Barcelona).
 * Tothom hi canvia a la mateixa mitjanit: cap classificació no barreja
 * reptes de 10 i de 15 fitxes. S'ha d'ajustar abans de publicar, a un dia
 * posterior a la publicació i a les regles noves de Firestore.
 */
export const RULES_V3_FROM = '2026-12-17';

/** Les regles del repte d'un dia. */
export function dailyRulesVersion(day: string): DailyRulesVersion {
  return day >= RULES_V3_FROM ? 3 : 2;
}

/** Un faristol: els identificadors de les fitxes, d'esquerra a dreta. */
export type Code = readonly number[];
/** La fila que s'està omplint: `null` és una casella buida. */
export type Row = readonly (number | null)[];

export interface CodeTile {
  c: CodeColor;
  n: number;
}

/**
 * La fitxa d'un identificador: les cinc primeres són els 1, les cinc
 * següents els 2 i les cinc darreres els 3, cada grup en l'ordre de
 * `CODE_COLORS` (com les files del faristol del jugador). Les identitats de
 * les 10 fitxes d'abans no canvien: els tresos s'hi afegeixen al final.
 */
export function tileOf(id: number): CodeTile {
  return { c: CODE_COLORS[id % CODE_COLORS.length], n: Math.floor(id / CODE_COLORS.length) + 1 };
}

/** «1 vermell», «3 lila»: el nom d'una fitxa (missatges i lectors de pantalla). */
export function tileName(id: number): string {
  const t = tileOf(id);
  return `${t.n} ${CODE_COLOR_LABELS[t.c]}`;
}

/** El marc d'una fitxa validada: al lloc, en un altre lloc o absent. */
export type Hint = 'green' | 'blue' | 'red';

/** El marc de cada fitxa d'un intent, en el mateix ordre que les fitxes. */
export function tileHints(secret: Code, guess: Code): Hint[] {
  // Primer es reserven les coincidències exactes. Una còpia només
  // justifica un marc i les blaves es reparteixen d'esquerra a dreta.
  const available = [...secret];
  const hints: Hint[] = guess.map((id, i) => {
    if (secret[i] !== id) return 'red';
    available[i] = -1;
    return 'green';
  });
  guess.forEach((id, i) => {
    if (hints[i] === 'green') return;
    const slot = available.indexOf(id);
    if (slot < 0) return;
    available[slot] = -1;
    hints[i] = 'blue';
  });
  return hints;
}

/** Una vermella al costat d'un encert igual només descarta la còpia de més. */
export function excessAt(guess: Code, hints: readonly Hint[], slot: number): boolean {
  return hints[slot] === 'red' && guess.some((id, i) => id === guess[slot] && hints[i] !== 'red');
}

export interface Feedback {
  /** Fitxes al seu lloc (marc verd). */
  green: number;
  /** Fitxes que l'oponent té en un altre lloc (marc blau). */
  blue: number;
  /** Fitxes que l'oponent no té (marc vermell). */
  red: number;
}

/** El recompte dels marcs d'un intent (per al missatge i les estadístiques). */
export function feedback(secret: Code, guess: Code): Feedback {
  const f: Feedback = { green: 0, blue: 0, red: 0 };
  for (const h of tileHints(secret, guess)) f[h]++;
  return f;
}

/**
 * Les fitxes que ja han tingut marc verd en algun intent, cadascuna a la seva
 * casella, i la resta de caselles buides: el que posa el botó «Verdes» a la
 * fila activa. No diu res que els marcs no hagin dit ja.
 */
export function knownGreens(secret: Code, guesses: readonly Code[]): (number | null)[] {
  const row = emptyRow(secret.length);
  for (const guess of guesses) guess.forEach((id, i) => secret[i] === id && (row[i] = id));
  return row;
}

/** Totes les combinacions sense repetició, en ordre lexicogràfic. */
export function allCodes(tiles = TILE_COUNT, length = CODE_LENGTH): number[][] {
  const out: number[][] = [];
  const current: number[] = [];
  const used = new Array<boolean>(tiles).fill(false);
  const walk = () => {
    if (current.length === length) {
      out.push([...current]);
      return;
    }
    for (let t = 0; t < tiles; t++) {
      if (used[t]) continue;
      used[t] = true;
      current.push(t);
      walk();
      current.pop();
      used[t] = false;
    }
  };
  walk();
  return out;
}

/** Quantes combinacions hi ha: tiles! / (tiles − length)!. */
export function codeCount(tiles = TILE_COUNT, length = CODE_LENGTH): number {
  let n = 1;
  for (let i = 0; i < length; i++) n *= tiles - i;
  return n;
}

/** La combinació número `index` en ordre lexicogràfic (la inversa de `codeIndex`). */
export function codeAt(index: number, tiles = TILE_COUNT, length = CODE_LENGTH): number[] {
  const free = Array.from({ length: tiles }, (_, i) => i);
  const out: number[] = [];
  let rest = ((index % codeCount(tiles, length)) + codeCount(tiles, length)) % codeCount(tiles, length);
  for (let pos = 0; pos < length; pos++) {
    const block = codeCount(tiles - pos - 1, length - pos - 1);
    const k = Math.floor(rest / block);
    rest %= block;
    out.push(free.splice(k, 1)[0]);
  }
  return out;
}

/** La posició d'una combinació en ordre lexicogràfic. */
export function codeIndex(code: Code, tiles = TILE_COUNT): number {
  const free = Array.from({ length: tiles }, (_, i) => i);
  let index = 0;
  for (let pos = 0; pos < code.length; pos++) {
    const k = free.indexOf(code[pos]);
    index += k * codeCount(tiles - pos - 1, code.length - pos - 1);
    free.splice(k, 1);
  }
  return index;
}

/** Una sola repetició en tota la fila exclou tant els trios com dues parelles. */
export function validCopies(row: Row, pair = false): boolean {
  const tiles = row.filter(id => id !== null);
  return tiles.length - new Set(tiles).size <= (pair ? 1 : 0);
}

/** Una combinació ben formada segons les regles de la partida. */
export function isCode(value: unknown, tiles = TILE_COUNT, length = CODE_LENGTH, pair = false): value is number[] {
  return (
    Array.isArray(value) &&
    value.length === length &&
    value.every((v) => Number.isInteger(v) && v >= 0 && v < tiles) &&
    validCopies(value, pair)
  );
}

/* ---------- Els faristols de cada dia ---------- */

/** El primer dia del RemiCodi: el faristol número 1. */
export const FIRST_CODE_DAY = '2026-12-15';

const dayUtc = (day: string) => {
  const [y, m, d] = day.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
};

/** Dies de calendari des del primer RemiCodi (negatiu abans). */
export function codeDayNumber(day: string): number {
  return Math.round((dayUtc(day) - dayUtc(FIRST_CODE_DAY)) / 86_400_000);
}

/** FNV-1a de 32 bits: llavors estables a partir d'un text. */
export function hashText(text: string): number {
  let hash = 0x811c9dc5;
  for (const char of text) {
    hash ^= char.charCodeAt(0);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

const dailyOrders = new Map<number, number[]>();

/** La llavor de l'ordre dels faristols: `v2` per a les 10 fitxes (no canvia), `v3` per a les 15. */
function orderSeed(tiles: number): string {
  if (tiles === RULES[2].tiles) return 'remicodi:faristols:v2';
  if (tiles === RULES[3].tiles) return 'remicodi:faristols:v3';
  return `remicodi:faristols:v2:${tiles}`;
}

/** El dia 0 de cada ordre: el primer RemiCodi (10 fitxes) o el primer dia de les 15. */
function orderStart(tiles: number): string {
  return tiles === RULES[3].tiles ? RULES_V3_FROM : FIRST_CODE_DAY;
}

/**
 * L'ordre dels faristols diaris: totes les combinacions (5.040 amb 10 fitxes,
 * 32.760 amb 15) barrejades amb una llavor fixa. Cada dia en treu la
 * següent, de manera que cap faristol es repeteix fins que s'acaba la llista i
 * dos dies seguits mai no comparteixen més de dues fitxes al mateix lloc
 * (vegeu `spreadOrder`). Les 10 fitxes conserven la llavor `v2` (els reptes
 * d'abans no canvien); les 15 en tenen una de nova (`v3`) i comencen a
 * `RULES_V3_FROM`. Altres mides, per al simulador, en tenen una de pròpia.
 */
export function dailyCodeOrder(tiles: number = TILE_COUNT): readonly number[] {
  let order = dailyOrders.get(tiles);
  if (!order) {
    order = Array.from({ length: codeCount(tiles) }, (_, i) => i);
    shuffleInPlace(order, createRng(hashText(orderSeed(tiles))));
    order = spreadOrder(order, tiles);
    dailyOrders.set(tiles, order);
  }
  return order;
}

/**
 * Reordena localment la seqüència perquè dos faristols consecutius no
 * s'assemblin massa (com a molt dues fitxes iguals al mateix lloc): si el
 * següent s'assembla massa a l'anterior, s'intercanvia amb el primer posterior
 * que no ho faci. Així es manté que no n'hi ha cap de repetit.
 */
function spreadOrder(order: number[], tiles: number): number[] {
  for (let i = 1; i < order.length; i++) {
    const prev = codeAt(order[i - 1], tiles);
    const close = (index: number) => feedback(prev, codeAt(index, tiles)).green > 2;
    if (!close(order[i])) continue;
    for (let j = i + 1; j < order.length; j++) {
      if (!close(order[j])) {
        [order[i], order[j]] = [order[j], order[i]];
        break;
      }
    }
  }
  return order;
}

/** El faristol de l'oponent d'un dia (data de Barcelona, `AAAA-MM-DD`): el mateix per a tothom. */
export function dailyCode(day: string, tiles: number = TILE_COUNT): number[] {
  const order = dailyCodeOrder(tiles);
  const n = Math.round((dayUtc(day) - dayUtc(orderStart(tiles))) / 86_400_000);
  return codeAt(order[((n % order.length) + order.length) % order.length], tiles);
}

/** El faristol d'una llavor (partides a l'atzar i, més endavant, reptes compartits). */
export function seedCode(seed: number, tiles: number = TILE_COUNT): number[] {
  const tag = tiles === RULES[3].tiles ? 'remicodi:llavor:v3' : 'remicodi:llavor';
  return codeAt(hashText(`${tag}:${seed >>> 0}`) % codeCount(tiles), tiles);
}

/* ---------- El dau amb parella opcional ---------- */

// Quatre diferents, o una de doble i dues de diferents. Hi ha sis maneres
// de situar la parella. Cada faristol té un sol índex i la mateixa probabilitat.
const PAIR_SLOTS = [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3]] as const;
const DISTINCT_COUNT = codeCount(TILE_COUNT);
export const DICE_COUNT = DISTINCT_COUNT + PAIR_SLOTS.length * codeCount(TILE_COUNT, 3);

export function diceCodeAt(index: number): number[] {
  if (index < DISTINCT_COUNT) return codeAt(index);
  const offset = index - DISTINCT_COUNT;
  const [a, b] = PAIR_SLOTS[offset % PAIR_SLOTS.length];
  const [twice, first, second] = codeAt(Math.floor(offset / PAIR_SLOTS.length), TILE_COUNT, 3);
  const rest = [first, second];
  return Array.from({ length: CODE_LENGTH }, (_, slot) => slot === a || slot === b ? twice : rest.shift()!);
}

export function diceCode(seed: number): number[] {
  const rng = createRng(seed);
  return diceCodeAt(Math.floor(rng() * DICE_COUNT));
}

/* ---------- La fila activa ---------- */

export function emptyRow(length = CODE_LENGTH): (number | null)[] {
  return new Array<number | null>(length).fill(null);
}

/**
 * Posa una fitxa a la fila. Sense casella, va a la primera lliure (si no n'hi
 * ha, no canvia res). Si la casella és plena, la fitxa d'abans torna al
 * faristol; si la fitxa ja era a la fila, es mou (i les dues s'intercanvien).
 */
export function placeTile(row: Row, id: number, slot?: number, pair = false): (number | null)[] {
  const out = [...row];
  // Amb el dau, el faristol ofereix una altra còpia. Per moure la de la
  // fila s'arrossega des de la casella. El validador comprova el límit.
  const from = pair ? -1 : out.indexOf(id);
  const to = slot ?? out.indexOf(null);
  if (to < 0 || to >= out.length || to === from) return out;
  if (from >= 0) out[from] = out[to];
  out[to] = id;
  return out;
}

/** Treu la fitxa d'una casella (torna al faristol). */
export function removeAt(row: Row, slot: number): (number | null)[] {
  const out = [...row];
  out[slot] = null;
  return out;
}

/** Intercanvia dues caselles de la fila (plenes o buides). */
export function swapSlots(row: Row, a: number, b: number): (number | null)[] {
  const out = [...row];
  [out[a], out[b]] = [out[b], out[a]];
  return out;
}

export function sameRow(a: Row, b: Row): boolean {
  return a.length === b.length && a.every((v, i) => v === b[i]);
}

/* ---------- Validar ---------- */

export type GuessError = 'acabada' | 'incompleta' | 'repetida';

/**
 * Per què no es pot validar la fila (o `null` si es pot): la partida ja ha
 * acabat, hi falten fitxes o és una combinació ja provada. Cap d'aquests
 * casos gasta un intent.
 */
export function guessError(guesses: readonly Code[], row: Row, secret: Code, maxTries = MAX_TRIES): GuessError | null {
  if (gameStatus(secret, guesses, maxTries) !== 'jugant') return 'acabada';
  if (row.some((v) => v === null)) return 'incompleta';
  if (guesses.some((g) => sameRow(g, row))) return 'repetida';
  return null;
}

export type GameStatus = 'jugant' | 'guanyada' | 'perduda';

export function gameStatus(secret: Code, guesses: readonly Code[], maxTries = MAX_TRIES): GameStatus {
  if (guesses.some((g) => sameRow(g, secret))) return 'guanyada';
  return guesses.length >= maxTries ? 'perduda' : 'jugant';
}

/* ---------- Les anotacions del jugador ---------- */

/** «no»: descartada; «si»: probable. Sense marca no hi ha entrada. */
export type Mark = 'no' | 'si';
export type Marks = Readonly<Record<number, Mark>>;

/** Cicle de la pulsació llarga: sense marca → descartada → probable → sense marca. */
export function cycleMark(marks: Marks, id: number): Record<number, Mark> {
  const out: Record<number, Mark> = { ...marks };
  const now = marks[id];
  if (!now) out[id] = 'no';
  else if (now === 'no') out[id] = 'si';
  else delete out[id];
  return out;
}

/* ---------- Puntuació ---------- */

/** Segons màxims d'una partida puntuable (un dia). */
export const MAX_SECONDS = 86_399;

/**
 * L'índex de la classificació: primer els intents, després el temps. Un
 * intent de menys sempre passa davant (100.000 > `MAX_SECONDS`). Les derrotes
 * no puntuen.
 */
export function codeScore(tries: number, seconds: number): number {
  return (MAX_TRIES + 1 - tries) * 100_000 - Math.min(MAX_SECONDS, Math.max(1, seconds));
}

/** «1 min 42 s», «58 s». */
export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const m = Math.floor(s / 60);
  return m ? `${m} min ${s % 60} s` : `${s} s`;
}
