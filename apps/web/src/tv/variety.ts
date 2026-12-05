/**
 * La varietat dels comentaris de la Remigi TV. Cada frase es tria entre
 * diverses variants de manera determinista (la mateixa partida, les mateixes
 * frases: el guió es prepara sencer abans de començar, per a les veus, i s'ha
 * de dir igual després). Però si la tria només depengués del torn, totes les
 * partides dirien el mateix al mateix torn. Per això hi entra una **sal**: la
 * llavor de la partida que es mira (`setVarietySalt`), i cada partida sona nova.
 */
let salt = 0;

/** La sal de la partida que es comenta ara (la seva llavor, per exemple). */
export function setVarietySalt(value: number): void {
  salt = value | 0;
}

/** Una barreja d'enters (estil «murmur»): canvis petits donen resultats ben diferents. */
function mix(a: number, b: number): number {
  let h = Math.imul(a | 0, 0x9e3779b1) ^ Math.imul((b | 0) + 0x632be5ab, 0x85ebca6b);
  h ^= h >>> 16;
  h = Math.imul(h, 0x7feb352d);
  h ^= h >>> 15;
  h = Math.imul(h, 0x846ca68b);
  h ^= h >>> 16;
  return h >>> 0;
}

/** L'índex de la variant per a `seed` entre `count` (amb la sal de la partida). */
export function variantIndex(seed: number, count: number): number {
  if (count <= 1) return 0;
  return mix(mix(seed, salt), count) % count;
}

/** Tria una variant. */
export function pickVariant<T>(options: readonly T[], seed: number): T {
  return options[variantIndex(seed, options.length)];
}
