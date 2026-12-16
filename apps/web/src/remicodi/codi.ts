import { createRng, shuffleInPlace, type TileColor } from '@remigi/core';

/*
 * El motor del RemiCodi: endevinar el faristol de l'oponent.
 *
 * L'oponent amaga 4 fitxes ordenades d'entre 10 (els quatre colors del
 * Remigi i el lila, amb l'1 i el 2), sense repetir-ne cap:
 * 10 · 9 · 8 · 7 = 5.040 faristols possibles. En validar un intent, les
 * pistes van agrupades: quantes fitxes són al seu lloc (verd) i quantes té
 * l'oponent en un altre lloc (blau), sense dir quines.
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
/** Números de cada color: l'1 i el 2. */
export const CODE_NUMBERS = 2;
/** Fitxes diferents del joc: 5 colors × 2 números. */
export const TILE_COUNT = CODE_COLORS.length * CODE_NUMBERS;

/** Un faristol: els identificadors de les fitxes, d'esquerra a dreta. */
export type Code = readonly number[];
/** La fila que s'està omplint: `null` és una casella buida. */
export type Row = readonly (number | null)[];

export interface CodeTile {
  c: CodeColor;
  n: number;
}

/**
 * La fitxa d'un identificador: les cinc primeres són els 1 i les cinc
 * següents els 2, cada grup en l'ordre de `CODE_COLORS` (com les dues files
 * del faristol del jugador).
 */
export function tileOf(id: number): CodeTile {
  return { c: CODE_COLORS[id % CODE_COLORS.length], n: Math.floor(id / CODE_COLORS.length) + 1 };
}

/** Què passa amb cada fitxa d'un intent: al lloc, en un altre lloc o absent. */
export type Hint = 'green' | 'blue' | 'red';

/**
 * Què passa amb cada fitxa d'un intent, en el mateix ordre. El joc no ho
 * mostra (les pistes van agrupades); serveix per comptar-les.
 */
export function tileHints(secret: Code, guess: Code): Hint[] {
  return guess.map((id, i) => (secret[i] === id ? 'green' : secret.includes(id) ? 'blue' : 'red'));
}

/** Les pistes agrupades d'un intent. */
export interface Feedback {
  /** Fitxes al seu lloc (verd). */
  green: number;
  /** Fitxes que l'oponent té en un altre lloc (blau). */
  blue: number;
  /** Fitxes que l'oponent no té. */
  red: number;
}

/** Les pistes agrupades: quantes fitxes al seu lloc, en un altre lloc i que no hi són. */
export function feedback(secret: Code, guess: Code): Feedback {
  const f: Feedback = { green: 0, blue: 0, red: 0 };
  for (const h of tileHints(secret, guess)) f[h]++;
  return f;
}

/**
 * Les pistes en ordre fix (primer els verds, després els blaus i al final
 * les que no hi són): no diuen a quina fitxa corresponen. Per al so i per
 * compartir.
 */
export function groupedHints(f: Feedback): Hint[] {
  return [...Array<Hint>(f.green).fill('green'), ...Array<Hint>(f.blue).fill('blue'), ...Array<Hint>(f.red).fill('red')];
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

/** Una combinació ben formada: la llargada justa i fitxes diferents i existents. */
export function isCode(value: unknown, tiles = TILE_COUNT, length = CODE_LENGTH): value is number[] {
  return (
    Array.isArray(value) &&
    value.length === length &&
    value.every((v) => Number.isInteger(v) && v >= 0 && v < tiles) &&
    new Set(value).size === length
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

/**
 * L'ordre dels faristols diaris: totes les combinacions (5.040 amb 10 fitxes)
 * barrejades amb una llavor fixa. Cada dia en treu la següent, de manera que
 * cap faristol es repeteix fins al cap de 5.040 dies (més de tretze anys) i
 * dos dies seguits mai no comparteixen més de dues fitxes al mateix lloc
 * (vegeu `spreadOrder`). Des del 16 de desembre de 2026 (10 fitxes amb el
 * lila) la llavor és la `v2`; altres mides, per al simulador, en tenen una de
 * pròpia.
 */
export function dailyCodeOrder(tiles: number = TILE_COUNT): readonly number[] {
  let order = dailyOrders.get(tiles);
  if (!order) {
    order = Array.from({ length: codeCount(tiles) }, (_, i) => i);
    shuffleInPlace(order, createRng(hashText(tiles === TILE_COUNT ? 'remicodi:faristols:v2' : `remicodi:faristols:v2:${tiles}`)));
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
  const n = codeDayNumber(day);
  return codeAt(order[((n % order.length) + order.length) % order.length], tiles);
}

/** El faristol d'una llavor (partides a l'atzar i, més endavant, reptes compartits). */
export function seedCode(seed: number, tiles: number = TILE_COUNT): number[] {
  return codeAt(hashText(`remicodi:llavor:${seed >>> 0}`) % codeCount(tiles), tiles);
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
export function placeTile(row: Row, id: number, slot?: number): (number | null)[] {
  const out = [...row];
  const from = out.indexOf(id);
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
