// Cada camí guarda les caselles en ordre. Un -1 és una casella pendent.
// Al Togans no es veu cap arribada i els números baixen.
export type Paths = number[][];
export interface Level {
  paths: Paths;
  /** Els camins que ja ensenyen l’arribada. */
  visible: number[];
}
/** El camí triat i el sentit en què creix. */
export interface Pick {
  path: number;
  step: 1 | -1;
}
export interface Target extends Pick {
  /** El graó que toca. */
  rung: number;
  from: number;
  /** L’altre tram, quan només hi falta un graó. */
  other: number;
}

export const isFixed = ({ paths, visible }: Level, path: number, rung: number) =>
  rung === 0 || rung === paths.length - 1 && visible.includes(path);
export const start = (level: Level): Paths => level.paths.map((cells, path) => cells.map((x, rung) => isFixed(level, path, rung) ? x : -1));
export const complete = (cells: number[]) => !cells.includes(-1);
export const finished = (rows: Paths) => rows.every(complete);
export const begun = (level: Level, rows: Paths, path: number) => rows[path].some((x, rung) => x >= 0 && !isFixed(level, path, rung));

const distance = (a: number, b: number, n: number) => Math.abs(a % n - b % n) + Math.abs(Math.floor(a / n) - Math.floor(b / n));
export const near = (a: number, b: number, n: number) => a >= 0 && b >= 0 && distance(a, b, n) === 1;
const around = (x: number, n: number) => [x - 1, x + 1, x - n, x + n].filter(y => y >= 0 && y < n * n && near(x, y, n));

/** Una partida desada només es recupera si tots els trams són possibles. */
export function legal(level: Level, rows: unknown): rows is Paths {
  const n = level.paths.length;
  if (!Array.isArray(rows) || rows.length !== n) return false;
  const seen = new Set<number>();
  return rows.every((cells, path) => {
    if (!Array.isArray(cells) || cells.length !== n) return false;
    const goal = level.paths[path], shown = level.visible.includes(path);
    return cells[0] === goal[0] && (!shown || cells[n - 1] === goal[n - 1]) &&
      (shown ? /^1+0*1*$/ : /^1+0*$/).test(cells.map(x => Number(x !== -1)).join('')) &&
      cells.every((x, i) => x === -1 || Number.isInteger(x) && x >= 0 && x < n * n && !seen.has(x) && seen.add(x) &&
        (!i || cells[i - 1] === -1 || near(x, cells[i - 1], n)));
  });
}

export function find(rows: Paths, cell: number) {
  for (const [path, cells] of rows.entries()) {
    const rung = cells.indexOf(cell);
    if (rung >= 0) return { path, rung };
  }
  return null;
}

/** El camí d’una fitxa. Creix des del tram on és. */
export function pickAt(level: Level, rows: Paths, path: number, rung: number): Pick {
  const cells = rows[path];
  if (!level.visible.includes(path)) return { path, step: 1 };
  return { path, step: (complete(cells) ? rung < cells.length - 1 : rung < cells.indexOf(-1)) ? 1 : -1 };
}

export function targetOf(rows: Paths, pick: Pick | null): Target | null {
  if (!pick || complete(rows[pick.path])) return null;
  const cells = rows[pick.path], { step } = pick;
  const rung = step === 1 ? cells.indexOf(-1) : cells.lastIndexOf(-1);
  return { ...pick, rung, from: cells[rung - step], other: cells[rung + step] ?? -1 };
}

export const fits = (rows: Paths, target: Target, cell: number) => !find(rows, cell) &&
  near(target.from, cell, rows.length) && (target.other === -1 || near(target.other, cell, rows.length));

export const put = (rows: Paths, path: number, rung: number, cell: number): Paths =>
  rows.map((cells, i) => i === path ? cells.map((x, j) => j === rung ? cell : x) : cells);

export const wrong = ({ paths }: Level, rows: Paths) => rows.flatMap((cells, path) => cells.filter((x, rung) => x >= 0 && x !== paths[path][rung]));

/** Retira cada tram des del primer graó mal posat. */
export function trim(level: Level, rows: Paths): Paths {
  return rows.map((row, path) => {
    const cells = [...row], n = cells.length;
    for (const step of level.visible.includes(path) ? [1, -1] : [1]) {
      let cut = false;
      for (let i = step === 1 ? 1 : n - 2; i >= 0 && i < n && !isFixed(level, path, i) && cells[i] >= 0; i += step) {
        cut ||= cells[i] !== level.paths[path][i];
        if (cut) cells[i] = -1;
      }
    }
    return cells;
  });
}

/** Els primers passos que encara deixen acabar aquest camí. */
function openings(level: Level, rows: Paths, { path, step, rung, from }: Target) {
  const n = rows.length, cells = rows[path], hidden = !level.visible.includes(path);
  const last = step === 1 ? cells.lastIndexOf(-1) + 1 : cells.indexOf(-1) - 1;
  const stop = cells[last], used = new Set(rows.flat()), out = new Set<number>();
  function visit(x: number, left: number, first: number) {
    if (hidden) {
      if (!left) { out.add(first); return; }
    } else {
      if (distance(x, stop, n) > left) return;
      if (left === 1) {
        if (near(x, stop, n)) out.add(first);
        return;
      }
    }
    for (const y of around(x, n)) {
      if (used.has(y)) continue;
      used.add(y);
      visit(y, left - 1, first < 0 ? y : first);
      used.delete(y);
    }
  }
  visit(from, hidden ? n - rung : Math.abs(last - rung) + 1, -1);
  return out.size;
}

export interface Tip extends Target {
  cell: number;
  reason: 'casella' | 'pas' | 'altres';
}
/** El graó més fàcil de deduir. */
export function tipFor(level: Level, rows: Paths, current?: number): Tip | null {
  const options = rows.flatMap((cells, path) => complete(cells) ? [] : (level.visible.includes(path) ? [1, -1] as const : [1] as const).map(step => {
    const target = targetOf(rows, { path, step })!;
    return { ...target, cell: level.paths[path][target.rung], ways: openings(level, rows, target),
      free: around(target.from, rows.length).filter(y => !find(rows, y)).length };
  }));
  options.sort((a, b) => a.ways - b.ways || Number(b.path === current) - Number(a.path === current) || a.free - b.free);
  const best = options[0];
  return best ? { ...best, reason: best.free === 1 ? 'casella' : best.ways === 1 ? 'pas' : 'altres' } : null;
}
