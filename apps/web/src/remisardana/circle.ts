// On va cada fitxa de la rotllana. Les mides van en fitxes i el centre és el 0.

export interface Spot { x: number; y: number }

/** Un cercle una mica quadrat: a la mateixa amplada hi caben fitxes més grosses. */
const SQUARE = 4;
const STEPS = 1440;
const bend = (n: number) => Math.sign(n) * Math.abs(n) ** (2 / SQUARE);
/** La volta sencera, des de dalt i en el sentit del rellotge. */
const curve = Array.from({ length: STEPS }, (_, i): Spot => {
  const angle = 2 * Math.PI * i / STEPS;
  return { x: bend(Math.sin(angle)), y: -bend(Math.cos(angle)) };
});
/** Les fitxes no giren. Dues no se solapen si estan prou lluny en horitzontal o en vertical. */
const gap = (a: Spot, b: Spot) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

/** Els llocs de `n` fitxes a la mateixa distància de les veïnes, i quanta n'hi ha. */
function spread(n: number, turn: number) {
  const start = Math.round((turn - Math.floor(turn)) * STEPS);
  let low = 0, high = 2, best: number[] = [];
  for (let tries = 0; tries < 24; tries++) {
    const distance = (low + high) / 2;
    const places = [start];
    let at = start;
    while (places.length <= n && at <= start + STEPS) {
      const from = curve[places[places.length - 1] % STEPS];
      do at++; while (at <= start + STEPS && gap(from, curve[at % STEPS]) < distance);
      places.push(at);
    }
    // Si hi caben totes i encara en sobra, es poden separar més.
    if (places.length > n && at <= start + STEPS) [low, best] = [distance, places.slice(0, n)];
    else high = distance;
  }
  return { distance: low, spots: best.map(place => curve[place % STEPS]) };
}

/**
 * Reparteix les fitxes que queden. `left` en té el lloc a la rotllana del
 * començament, de `total` fitxes. Quan en marxen, la rotllana es fa petita i
 * cada fitxa es queda tan a prop com pot d'on era.
 */
export function layout(total: number, left: readonly number[]): Spot[] {
  const n = left.length;
  const turn = left.reduce((sum, place, i) => sum + place / total - i / n, 0) / n;
  // Una o dues fitxes soles també han de deixar veure el mig de la plaça.
  const { distance, spots } = n < 3 ? { distance: 1.2, spots: left.map((_, i) => curve[Math.round((i / n + turn + 1) * STEPS) % STEPS]) } : spread(n, turn);
  return spots.map(({ x, y }) => ({ x: x / distance, y: y / distance }));
}

/** El costat del tauler, on ha de cabre la rotllana sencera. */
export const sideOf = (total: number) => 2 / spread(total, 0).distance + 1.28;
