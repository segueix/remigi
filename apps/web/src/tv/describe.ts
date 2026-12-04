import { analyzeMeld, isNumberTile, type Meld, type Tile, type TileColor } from '@remigi/core';

/**
 * Com es diuen en veu alta les fitxes i les jugades. Tot surt de les fitxes
 * de debò (mai d'una suposició): «el 7 vermell», «un grup de 9»,
 * «una escala blava del 3 al 6».
 */

const COLOR_M: Record<TileColor, string> = { red: 'vermell', blue: 'blau', black: 'negre', orange: 'groc' };
const COLOR_PL: Record<TileColor, string> = { red: 'vermells', blue: 'blaus', black: 'negres', orange: 'grocs' };
const COLOR_F: Record<TileColor, string> = { red: 'vermella', blue: 'blava', black: 'negra', orange: 'groga' };

/** «el 7», «l'1», «l'11». */
export function theNumber(value: number): string {
  return value === 1 || value === 11 ? `l’${value}` : `el ${value}`;
}

/** «del 3», «de l'1», «de l'11». */
function fromNumber(value: number): string {
  return value === 1 || value === 11 ? `de l’${value}` : `del ${value}`;
}

/** «al 6», «a l'11». */
function toNumber(value: number): string {
  return value === 1 || value === 11 ? `a l’${value}` : `al ${value}`;
}

/** «el 7 vermell», «un joker». */
export function tileName(tile: Tile): string {
  return isNumberTile(tile) ? `${theNumber(tile.value)} ${COLOR_M[tile.color]}` : 'un joker';
}

/** Enumera en català: «a», «a i b», «a, b i c». */
export function listJoin(items: readonly string[]): string {
  if (items.length <= 1) return items[0] ?? '';
  return `${items.slice(0, -1).join(', ')} i ${items[items.length - 1]}`;
}

/** Les fitxes, ordenades per color i número, amb els jokers al final. */
export function tilesName(tiles: readonly Tile[]): string {
  const sorted = [...tiles].sort((a, b) => {
    if (!isNumberTile(a)) return 1;
    if (!isNumberTile(b)) return -1;
    return a.color === b.color ? a.value - b.value : a.color.localeCompare(b.color);
  });
  // Les dues còpies de la mateixa fitxa: «els dos 9 vermells», «els dos jokers».
  const names: string[] = [];
  for (let i = 0; i < sorted.length; i++) {
    const tile = sorted[i];
    const next = sorted[i + 1];
    const same =
      next !== undefined &&
      (isNumberTile(tile) && isNumberTile(next)
        ? tile.color === next.color && tile.value === next.value
        : !isNumberTile(tile) && !isNumberTile(next));
    if (same) {
      names.push(isNumberTile(tile) ? `els dos ${tile.value} ${COLOR_PL[tile.color]}` : 'els dos jokers');
      i++;
    } else {
      names.push(tileName(tile));
    }
  }
  return listJoin(names);
}

/** Màxim de fitxes que es diuen una per una; amb més, es diu quantes són. */
export const MAX_TILES_SAID = 4;

/** Les fitxes per nom si són poques, o quantes són si en són moltes. */
export function tilesOrCount(tiles: readonly Tile[]): string {
  return tiles.length <= MAX_TILES_SAID ? tilesName(tiles) : `${tiles.length} fitxes`;
}

/** «un grup de 9», «una escala blava del 3 al 6». Null si no és vàlida. */
export function meldName(meld: Meld): string | null {
  const info = analyzeMeld(meld);
  if (!info.valid) return null;
  const numbers = meld.filter(isNumberTile);
  if (info.kind === 'group') {
    return `un grup de ${meld.length === 4 ? 'quatre' : 'tres'} ${numbers[0].value}`;
  }
  const anchorIndex = meld.findIndex(isNumberTile);
  const anchor = meld[anchorIndex];
  if (!isNumberTile(anchor)) return null;
  const first = anchor.value - anchorIndex;
  const last = first + meld.length - 1;
  return `una escala ${COLOR_F[anchor.color]} ${fromNumber(first)} ${toNumber(last)}`;
}

/** Diverses jugades: «un grup de tres 9 i una escala blava del 3 al 6». */
export function meldsName(melds: readonly Meld[]): string {
  return listJoin(melds.map(meldName).filter((name): name is string => name !== null));
}

/**
 * Els noms compostos dels bots, separats per llegir-los i dir-los millor:
 * «GuineuAstuta» → «Guineu Astuta», «PopVuitMans» → «Pop Vuit Mans». Els noms
 * que ja tenen espais (els rivals de la lliga) queden igual.
 */
export function displayName(name: string): string {
  return name.replace(/([a-zà-ÿ])([A-ZÀ-Þ])/g, '$1 $2');
}

/** «de Grau», «d’Eriçó Punxes»: la preposició apostrofada davant de vocal (o hac i vocal). */
export function deName(name: string): string {
  return /^h?[aeiouàèéíïòóúü]/i.test(name) ? `d’${name}` : `de ${name}`;
}
