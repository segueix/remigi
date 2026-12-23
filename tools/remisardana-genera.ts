/**
 * Genera els nivells del RemiSardana: `npx tsx tools/remisardana-genera.ts`.
 *
 * Comença amb la rotllana buida i hi va posant grups i escales sencers en
 * qualsevol lloc, també al mig d'un altre conjunt. Treure'ls al revés sempre és
 * una solució. De les rotllanes que surten, es queda les que tenen la dificultat
 * que toca: la probabilitat que guanyi un jugador que tria a l'atzar un conjunt
 * sencer i només evita el que el deixaria sense sortida de seguida. No cal
 * simular partides, perquè hi ha prou pocs estats per calcular-la exacta.
 */
import { writeFileSync } from 'node:fs';
import { decode, encode, remove, sets, solve, type Ring } from '../apps/web/src/remisardana/puzzle';

const PER_SERIES = 10;
// La pista mira els mateixos estats al mòbil i no ha de fer esperar.
const LIMIT = 900;
// Fitxes, número més alt i probabilitat de guanyar del primer i de l'últim nivell.
const series: [number, number, number, number][] = [
  [12, 6, .5, .42], [15, 6, .5, .4], [15, 7, .44, .36], [15, 7, .4, .32],
  [18, 7, .38, .3], [18, 7, .34, .27], [18, 8, .31, .24], [21, 8, .3, .22],
  [21, 8, .26, .2], [21, 8, .23, .17], [21, 8, .2, .15], [24, 8, .19, .14],
  [24, 9, .17, .11], [24, 9, .14, .08],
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
function shuffle<T>(list: T[]) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = below(i + 1);
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

/** Un grup o una escala, en qualsevol dels ordres que valen. */
function anySet(length: number, high: number) {
  if (random() < .5) {
    const number = 1 + below(high);
    return shuffle([0, 1, 2, 3]).slice(0, length).map(color => color * 10 + number);
  }
  const first = 10 * below(4) + 1 + below(high - length + 1);
  const run = Array.from({ length }, (_, i) => first + i);
  return random() < .5 ? run : run.reverse();
}

function build(count: number, high: number): Ring | null {
  let ring: Ring = [];
  while (ring.length < count) {
    const left = count - ring.length;
    // Les que quedin s'han de poder repartir en conjunts de tres i de quatre.
    const length = pick([3, 3, 3, 4].filter(n => left >= n && ![1, 2, 5].includes(left - n)));
    let set = anySet(length, high);
    for (let tries = 0; set.some(tile => ring.includes(tile)); tries++) {
      if (tries > 60) return null;
      set = anySet(length, high);
    }
    const at = below(ring.length + 1);
    ring = [...ring.slice(0, at), ...set, ...ring.slice(at)];
  }
  // Que l'últim conjunt no sempre comenci a dalt.
  const turn = below(count);
  return [...ring.slice(turn), ...ring.slice(0, turn)];
}

/** La probabilitat exacta que el jugador simulat buidi la rotllana. */
function chance(ring: Ring) {
  const known = new Map<string, number>();
  function visit(left: Ring): number {
    if (!left.length) return 1;
    const key = left.join();
    const before = known.get(key);
    if (before !== undefined) return before;
    const all = sets(left);
    const largest = all.filter(set => !all.some(other => other.length > set.length && set.every(tile => other.includes(tile))));
    const next = largest.map(set => remove(left, set));
    const alive = next.filter(ring => !ring.length || sets(ring).length);
    const options = alive.length ? alive : next;
    const value = options.length ? options.reduce((sum, ring) => sum + visit(ring), 0) / options.length : 0;
    known.set(key, value);
    return value;
  }
  return { rate: visit(ring), states: known.size };
}

const levels: string[] = [];
series.forEach(([count, high, easy, hard], s) => {
  seed = 20261223 + s;
  const report: string[] = [];
  for (let i = 0; i < PER_SERIES; i++) {
    const target = easy + (hard - easy) * i / (PER_SERIES - 1);
    let found = '';
    while (!found) {
      const ring = build(count, high);
      // Al començament hi ha d'haver on triar, i les combinacions han de sortir quan es tanca.
      if (!ring || sets(ring).length < 2 || sets(ring).length > count / 3 + 1) continue;
      const { rate, states } = chance(ring);
      if (Math.abs(rate - target) > Math.max(target * .06, .01) || states > LIMIT) continue;
      const text = encode(ring);
      if (!levels.includes(text) && solve(decode(text)).path) {
        found = text;
        report.push(Math.round(100 * rate) + '%');
      }
    }
    levels.push(found);
  }
  console.log('Sèrie ' + (s + 1), count + ' fitxes', Math.round(performance.now() / 1000) + ' s ·', report.join(' '));
});

writeFileSync(new URL('../apps/web/src/remisardana/levels.ts', import.meta.url),
  '// Fitxer generat per tools/remisardana-genera.ts. No l’editis a mà.\n' +
  'export default [\n' + levels.map(level => `  '${level}',\n`).join('') + '];\n');
