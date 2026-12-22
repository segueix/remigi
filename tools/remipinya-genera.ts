/**
 * Genera els nivells del RemiPinya: `npx tsx tools/remipinya-genera.ts`.
 *
 * Reparteix grups i escales a l'atzar en una pinya simètrica i hi canvia fitxes
 * de lloc fins que té la dificultat que toca i es pot buidar. La dificultat és
 * quantes partides guanya un jugador simulat que agafa sempre el que fa marxar
 * fitxes o el que més lliga amb el faristol. Els 140 nivells van de dificultat
 * mitjana a mitjana-difícil: aquell jugador en guanya de sis de cada deu a un.
 */
import { writeFileSync } from 'node:fs';
import { decode, encode, freeScales, isDone, isFull, partners, solve, start, take, type Level } from '../apps/web/src/remipinya/puzzle';

const PER_SERIES = 10;
// La pista fa la mateixa cerca al mòbil i no ha de fer esperar.
const LIMIT = 5_000;
// Fitxes del primer i de l'últim nivell, amplada màxima, número més alt, llocs
// del faristol i partides guanyades del primer i de l'últim nivell.
const series: [number, number, number, number, number, number, number][] = [
  [12, 12, 4, 6, 5, .6, .48], [12, 15, 5, 6, 5, .55, .42], [15, 15, 5, 6, 5, .5, .38], [15, 15, 5, 7, 5, .46, .34],
  [15, 18, 5, 7, 5, .42, .3], [15, 18, 5, 7, 5, .38, .27], [18, 18, 5, 7, 5, .35, .24], [18, 18, 5, 7, 5, .32, .22],
  [18, 21, 5, 8, 6, .29, .2], [18, 21, 6, 8, 6, .27, .18], [21, 21, 6, 8, 6, .25, .16], [21, 21, 6, 8, 6, .22, .14],
  [21, 24, 6, 8, 6, .2, .12], [21, 24, 6, 8, 6, .18, .1],
];

let seed = 0;
function random() {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
}
const below = (n: number) => Math.floor(random() * n);
const pick = <T>(list: T[]) => list[below(list.length)];

/** Les amplades de cada filera. Dues de seguides difereixen en un nombre senar i així s'encavalquen. */
function shape(count: number, widest: number) {
  const rows = [1 + below(widest)];
  let sum = rows[0];
  while (sum < count) {
    const width = rows[rows.length - 1] + pick([-3, -1, -1, 1, 1, 3]);
    if (width < 1 || width > widest) return null;
    rows.push(width);
    sum += width;
  }
  return sum === count && rows.length > 1 && rows.length <= 7 ? rows : null;
}

/**
 * Grups i escales sense cap fitxa repetida, barrejats. Els grups són de tres,
 * perquè marxen quan arriba la tercera fitxa. Les escales de quatre poden
 * marxar senceres si l'última que hi arriba és del mig.
 */
function deal(count: number, high: number) {
  const tiles = new Set<number>();
  let left = count;
  while (left > 0) {
    // Les que quedin s'han de poder repartir en trios i quartets.
    const length = pick([3, 3, 3, 4].filter(n => left >= n && ![1, 2, 5].includes(left - n)));
    const groups = length > 3 ? [] : Array.from({ length: 4 * high }, (_, i) =>
      [0, 1, 2].map(n => (Math.floor(i / high) + n) % 4 * 10 + i % high + 1));
    const runs = Array.from({ length: 4 * (high - length + 1) }, (_, i) =>
      Array.from({ length }, (_, n) => Math.floor(i / (high - length + 1)) * 10 + i % (high - length + 1) + 1 + n));
    const fits = [groups, runs].map(sets => sets.filter(set => set.every(tile => !tiles.has(tile)))).filter(sets => sets.length);
    if (!fits.length) return null;
    const set = pick(pick(fits));
    set.forEach(tile => tiles.add(tile));
    left -= length;
  }
  const list = [...tiles];
  for (let i = list.length - 1; i > 0; i--) {
    const j = below(i + 1);
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

function build(count: number, widest: number, high: number, slots: number) {
  let rows: number[] | null = null, tiles: number[] | null = null;
  while (!rows) rows = shape(count, widest);
  while (!tiles) tiles = deal(count, high);
  const width = Math.max(...rows);
  let next = 0;
  return decode(encode({ slots, rows: rows.length,
    scales: rows.flatMap((w, row) => Array.from({ length: w }, (_, i) => ({ tile: tiles![next++], row, x: width - w + 2 * i }))) }));
}

/** Intercanvia el lloc de dues fitxes. */
function swap(level: Level): Level {
  const scales = level.scales.map(s => ({ ...s }));
  const a = pick(scales), b = pick(scales);
  [a.tile, b.tile] = [b.tile, a.tile];
  return { ...level, scales };
}

/** Juga una partida i diu quina part de les fitxes ha pogut agafar. */
function play(level: Level) {
  let state = start;
  while (!isDone(level, state)) {
    const free = isFull(level, state) ? [] : freeScales(level, state);
    if (!free.length) return Math.min(.999, state.taken.size / level.scales.length);
    let best = state, high = -1;
    for (const i of free) {
      const next = take(level, state, i);
      const value = next.gone.size * 10 + partners(state.rack, level.scales[i].tile) + random();
      if (value > high) { high = value; best = next.state; }
    }
    state = best;
  }
  return 1;
}
function winRate(level: Level, games: number) {
  let won = 0;
  for (let i = 0; i < games; i++) won += Number(play(level) === 1);
  return won / games;
}

/** Encara que no guanyi mai, com més lluny arriba més a prop és de poder-ho fer. */
function reach(level: Level) {
  let sum = 0;
  for (let i = 0; i < 40; i++) sum += play(level);
  return sum;
}

const levels: string[] = [];
series.forEach(([from, to, widest, high, slots, easy, hard], s) => {
  seed = 20261324 + s;
  const report: string[] = [];
  for (let i = 0; i < PER_SERIES; i++) {
    const part = i / (PER_SERIES - 1);
    const wanted = Math.round(from + (to - from) * part);
    // Amb set o vuit fitxes calen escales de quatre, massa difícils per començar.
    const count = wanted < 9 ? 3 * Math.round(wanted / 3) : wanted, target = easy + (hard - easy) * part;
    // Amb percentatges molt petits, mil partides no afinen més que això.
    const margin = Math.max(target * .12, .01);
    let found = '';
    while (!found) {
      let level = build(count, widest, high, slots), far = reach(level), rate = winRate(level, 60);
      for (let tries = 0; !rate && tries < 300; tries++) {
        const other = swap(level), otherFar = reach(other);
        if (otherFar >= far) [level, far, rate] = [other, otherFar, winRate(other, 60)];
      }
      if (!rate) continue;
      // Acosta el tauler a la dificultat que toca, canviant dues fitxes cada vegada.
      for (let tries = 0; tries < 150 && !found; tries++) {
        if (Math.abs(rate - target) <= margin) {
          rate = winRate(level, 1000);
          const text = encode(level);
          if (Math.abs(rate - target) <= margin && !levels.includes(text) && solve(level, start, LIMIT).path) found = text;
        }
        const other = swap(level), otherRate = winRate(other, 250);
        if (otherRate && Math.abs(otherRate - target) <= Math.abs(rate - target) && !found) [level, rate] = [other, otherRate];
      }
      if (found) report.push(count + '/' + Math.round(100 * rate) + '%');
    }
    levels.push(found);
  }
  console.log('Sèrie ' + (s + 1), Math.round(performance.now() / 1000) + ' s ·', report.join(' '));
});

writeFileSync(new URL('../apps/web/src/remipinya/levels.ts', import.meta.url),
  '// Fitxer generat per tools/remipinya-genera.ts. No l’editis a mà.\n' +
  'export default [\n' + levels.map(level => `  '${level}',\n`).join('') + '];\n');
