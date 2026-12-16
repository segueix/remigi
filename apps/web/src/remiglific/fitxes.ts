import type { Meld, NumberTile, TileColor } from '@remigi/core';

/*
 * Les 32 fitxes del RemiGlífic: de l'1 al 8 en vermell, blau, groc i negre,
 * una sola còpia de cada. Sense comodins.
 *
 * Al catàleg cada fitxa són dos caràcters: la lletra del color (V vermell,
 * B blau, G groc, N negre) i el número. El groc és `orange` dins del motor,
 * com a tot el Remigi. L'identificador segueix el format del motor
 * (`red-8-a`): així les fitxes es poden fer servir amb `turnDraft`, el
 * `BoardView` i la resta de peces del joc sense cap adaptador.
 *
 * Cada fitxa té també un índex de 0 a 31 (color × 8 + número − 1), que és el
 * bit que ocupa a les màscares del cercador exacte (`solver.ts`).
 */

export const MIN_NUMBER = 1;
export const MAX_NUMBER = 8;
export const TILE_TOTAL = 32;

/** L'ordre dels colors als índexs: vermell, blau, groc i negre. */
export const GLYPH_COLORS: readonly TileColor[] = ['red', 'blue', 'orange', 'black'];
const LETTERS = ['V', 'B', 'G', 'N'] as const;
export type ColorLetter = (typeof LETTERS)[number];

export function colorOfLetter(letter: string): TileColor | null {
  const index = LETTERS.indexOf(letter as ColorLetter);
  return index < 0 ? null : GLYPH_COLORS[index];
}

export function letterOfColor(color: TileColor): ColorLetter {
  return LETTERS[GLYPH_COLORS.indexOf(color)];
}

/** La fitxa de l'índex (0–31). */
export function tileAt(index: number): NumberTile {
  const color = GLYPH_COLORS[Math.floor(index / MAX_NUMBER)];
  const value = (index % MAX_NUMBER) + 1;
  return { id: `${color}-${value}-a`, kind: 'number', color, value };
}

/** Les 32 fitxes, en l'ordre dels índexs. */
export const ALL_TILES: readonly NumberTile[] = Array.from({ length: TILE_TOTAL }, (_, i) => tileAt(i));

const BY_ID = new Map(ALL_TILES.map((tile, index) => [tile.id, index]));

/** L'índex d'una fitxa a partir del seu identificador (o -1 si no és del joc). */
export function indexOfId(id: string): number {
  return BY_ID.get(id) ?? -1;
}

export function tileOfId(id: string): NumberTile | null {
  const index = indexOfId(id);
  return index < 0 ? null : ALL_TILES[index];
}

/** «V8» → índex, o -1 si el codi no és vàlid. */
export function indexOfCode(code: string): number {
  if (code.length !== 2) return -1;
  const color = LETTERS.indexOf(code[0] as ColorLetter);
  const value = code.charCodeAt(1) - 48;
  if (color < 0 || value < MIN_NUMBER || value > MAX_NUMBER) return -1;
  return color * MAX_NUMBER + value - 1;
}

export function codeOfIndex(index: number): string {
  return `${LETTERS[Math.floor(index / MAX_NUMBER)]}${(index % MAX_NUMBER) + 1}`;
}

export function codeOfTile(tile: NumberTile): string {
  return `${letterOfColor(tile.color)}${tile.value}`;
}

/**
 * Talla una cadena de fitxes enganxades («B1N1B2») en codis. Retorna null si
 * la longitud és senar o algun codi no és vàlid.
 */
export function splitCodes(text: string): number[] | null {
  if (text.length === 0 || text.length % 2 !== 0) return null;
  const out: number[] = [];
  for (let i = 0; i < text.length; i += 2) {
    const index = indexOfCode(text.slice(i, i + 2));
    if (index < 0) return null;
    out.push(index);
  }
  return out;
}

export function meldOfIndexes(indexes: readonly number[]): NumberTile[] {
  return indexes.map((i) => ALL_TILES[i]);
}

/** Una jugada com es veu al catàleg: «G1G2G3». */
export function meldCode(meld: Meld): string {
  return meld.map((tile) => (tile.kind === 'number' ? codeOfTile(tile) : '??')).join('');
}

/** La taula sencera com al catàleg, amb espais entre jugades. */
export function boardCode(board: readonly Meld[]): string {
  return board.map(meldCode).join(' ');
}

/** La màscara de 32 bits (sense signe) d'un conjunt d'índexs. */
export function maskOf(indexes: Iterable<number>): number {
  let mask = 0;
  for (const i of indexes) mask = (mask | bit(i)) >>> 0;
  return mask;
}

/** El bit d'un índex, sempre positiu (el 31 inclòs). */
export function bit(index: number): number {
  return (1 << index) >>> 0;
}

export function maskOfMelds(melds: readonly Meld[]): number {
  return maskOf(melds.flat().map((tile) => indexOfId(tile.id)));
}

export function popcount(mask: number): number {
  let m = mask >>> 0;
  let n = 0;
  while (m) {
    m = (m & (m - 1)) >>> 0;
    n++;
  }
  return n;
}

/** Els índexs d'una màscara, de petit a gran. */
export function indexesOf(mask: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < TILE_TOTAL; i++) if (hasBit(mask, i)) out.push(i);
  return out;
}

/*
 * Les operacions de bits de JavaScript treballen amb enters de 32 bits amb
 * signe: el bit 31 surt negatiu. `& (1 << i)` el detecta igualment (és
 * diferent de 0), i després de cada `|` o `&` es torna sense signe amb `>>> 0`.
 */
export function hasBit(mask: number, index: number): boolean {
  return (mask & (1 << index)) !== 0;
}
