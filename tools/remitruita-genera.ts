/**
 * Genera els nivells del RemiTruita: `npx tsx tools/remitruita-genera.ts`.
 *
 * Tria grups i escales sencers, en barreja les fitxes i busca el mínim de girs per
 * buidar la paella. De les piles que surten, es queda les que tenen la dificultat que
 * toca: la probabilitat que l'acabi, amb els girs que dona el nivell, un jugador que
 * tria a l'atzar un gir que ajunti dues fitxes sense separar cap parella. No cal simular
 * partides, perquè hi ha prou poques piles per calcular-la exacta.
 */
import { writeFileSync } from 'node:fs';
import { links } from '../apps/web/src/remisalts/puzzle';
import { atLeast, canServe, encode, flipped, served, solve, SPARE, type Pile } from '../apps/web/src/remitruita/puzzle';

const PER_SERIES = 10;
// La pista fa la mateixa cerca al mòbil i no ha de fer esperar.
const LIMIT = 2_500;
// Mides dels conjunts, mínim de girs i probabilitat del primer i de l'últim nivell.
const series: [number[][], number, number, number][] = [
  [[[3, 3, 3]], 4, .5, .42], [[[3, 3, 3], [4, 4]], 4, .5, .4],
  [[[3, 3, 4]], 5, .44, .36], [[[3, 3, 4], [4, 4]], 5, .4, .32],
  [[[3, 3, 4], [3, 4, 4]], 5, .38, .3], [[[3, 3, 4], [3, 3, 3, 3]], 5, .34, .27],
  [[[3, 3, 4], [3, 4, 4]], 6, .31, .24], [[[3, 3, 3, 3], [3, 4, 4]], 6, .3, .22],
  [[[3, 3, 4], [3, 4, 4], [3, 3, 3, 3]], 6, .26, .2], [[[3, 4, 4], [3, 3, 3, 3]], 6, .23, .17],
  [[[3, 4, 4], [3, 3, 3, 3], [4, 4, 4]], 6, .2, .15], [[[3, 4, 4], [3, 3, 3, 3]], 7, .19, .14],
  [[[3, 4, 4], [3, 3, 3, 3], [4, 4, 4]], 7, .17, .11], [[[3, 4, 4], [3, 3, 3, 3], [4, 4, 4]], 7, .14, .08],
];

let seed = 0;
function random() {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
}
const below = (n: number) => Math.floor(random() * n);
function shuffle<T>(list: T[]) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = below(i + 1);
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

/** Un grup o una escala. */
function anySet(length: number) {
  if (random() < .5) {
    const number = 1 + below(9);
    return shuffle([0, 1, 2, 3]).slice(0, length).map(color => color * 10 + number);
  }
  const first = 10 * below(4) + 1 + below(10 - length);
  return Array.from({ length }, (_, i) => first + i);
}
function build(sizes: number[]): Pile | null {
  const tiles: number[] = [];
  for (const length of sizes) {
    let set = anySet(length);
    for (let tries = 0; set.some(tile => tiles.includes(tile)); tries++) {
      if (tries > 60) return null;
      set = anySet(length);
    }
    tiles.push(...set);
  }
  return shuffle(tiles);
}

const counts = (pile: Pile) => Array.from({ length: pile.length - 1 }, (_, i) => i + 2);
/** Els girs que posen la fitxa de dalt al costat d'una que hi lliga, sense separar cap parella. */
const useful = (pile: Pile) => counts(pile).filter(n => n < pile.length && links(pile[0], pile[n]) && !links(pile[n - 1], pile[n]));

/** Els girs que faria el jugador simulat. */
function options(pile: Pile) {
  const alive = (list: number[]) => list.filter(n => canServe(flipped(pile, n)));
  const good = alive(useful(pile));
  if (good.length) return good;
  const calm = alive(counts(pile).filter(n => n === pile.length || !links(pile[n - 1], pile[n])));
  return calm.length ? calm : counts(pile);
}
/** La probabilitat exacta que buidi la paella. */
function chance(pile: Pile, limit: number) {
  const known = new Map<string, number>();
  function visit(pile: Pile, left: number): number {
    if (!pile.length) return 1;
    if (atLeast(pile) > left) return 0;
    const key = left + ':' + pile.join();
    const before = known.get(key);
    if (before !== undefined) return before;
    const all = options(pile);
    const value = all.reduce((sum, n) => sum + visit(flipped(pile, n), left - 1), 0) / all.length;
    known.set(key, value);
    return value;
  }
  return visit(pile, limit);
}

/** El més que ha de mirar la pista en trenta partides fetes mig a l'atzar. */
function hintCost(pile: Pile, limit: number) {
  let most = 0;
  for (let game = 0; game < 30; game++) {
    let now = pile;
    for (let left = limit; left && now.length; left--) {
      most = Math.max(most, solve(now, left).states);
      const list = game % 2 ? counts(now) : options(now);
      now = flipped(now, list[below(list.length)]);
    }
  }
  return most;
}

const levels: string[] = [];
series.forEach(([shapes, girs, easy, hard], s) => {
  seed = 20261224 + s;
  const report: string[] = [];
  for (let i = 0; i < PER_SERIES; i++) {
    const target = easy + (hard - easy) * i / (PER_SERIES - 1);
    const sizes = shapes[i % shapes.length];
    let found = '';
    while (!found) {
      const pile = build(sizes);
      // Cap combinació feta, i al començament hi ha d'haver on triar.
      if (!pile || served(pile).length || atLeast(pile) > girs || useful(pile).length < 2) continue;
      const rate = chance(pile, girs + SPARE);
      if (Math.abs(rate - target) > Math.max(target * .06, .01)) continue;
      if (solve(pile, girs).path?.length !== girs || hintCost(pile, girs + SPARE) > LIMIT) continue;
      const text = encode(pile, girs);
      if (!levels.includes(text)) {
        found = text;
        report.push(pile.length + '/' + Math.round(100 * rate) + '%');
      }
    }
    levels.push(found);
  }
  console.log('Sèrie ' + (s + 1), girs + ' girs', Math.round(performance.now() / 1000) + ' s ·', report.join(' '));
});

writeFileSync(new URL('../apps/web/src/remitruita/levels.ts', import.meta.url),
  '// Fitxer generat per tools/remitruita-genera.ts. No l’editis a mà.\n' +
  'export default [\n' + levels.map(level => `  '${level}',\n`).join('') + '];\n');
