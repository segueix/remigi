/**
 * El calibratge del RemiCodi: tres jugadors automàtics proven tots els
 * faristols possibles. Compara la configuració del joc (10 fitxes, els cinc
 * colors amb el lila, l'1 i el 2, i un marc per fitxa) amb les pistes
 * agrupades: amb 10 fitxes (provades i descartades el 16 de desembre de 2026)
 * i amb 8 (la primera versió).
 *
 *     npx tsx tools/remicodi-calibratge.ts            (escriu docs/REMICODI-CALIBRATGE.md)
 *     npx tsx tools/remicodi-calibratge.ts --sense-escriure
 *
 * No va al paquet del jugador: només importa el motor pur
 * (`apps/web/src/remicodi/codi.ts`), igual que les proves.
 *
 * - Marc per fitxa (el joc): verd, blau o vermell per a cada fitxa.
 * - Pistes agrupades: quantes fitxes són al seu lloc i quantes en un altre
 *   lloc, sense dir quines.
 *
 * Els jugadors no tenen límit d'intents (en fan fins a encertar, com a molt
 * 30): així la mateixa simulació diu què passaria amb 6, 7, 8 o 10 intents.
 *
 * - Principiant (elemental): només recorda les pistes dels dos darrers intents. Tria a
 *   l'atzar un faristol que hi encaixi i que no hagi provat abans.
 * - Intermedi: descarta totes les combinacions incompatibles amb les pistes i
 *   en tria una de les que queden, a l'atzar.
 * - Avançat: tria l'intent que dona més informació (l'entropia de les pistes
 *   sobre les combinacions possibles); en cas d'empat, una de possible.
 *
 * Amb 8 fitxes es juguen els 1.680 faristols (els aleatoris, tres cops cada
 * un). Amb 10, els 5.040 una vegada; l'avançat avalua com a molt 700
 * candidats per torn (una mostra fixa) perquè la simulació acabi en segons.
 */
import { writeFileSync } from 'node:fs';
import { createRng, type Rng } from '../packages/core/src/core/random';
import { allCodes, codeCount, CODE_LENGTH, MAX_TRIES } from '../apps/web/src/remicodi/codi';

const LIMIT = 30;

type Pistes = 'agrupades' | 'per fitxa';

interface Config {
  name: string;
  tiles: number;
  pistes: Pistes;
  codes: number[][];
  /**
   * Les pistes d'un intent `b` contra el secret `a` (per índex). Agrupades:
   * verds × 5 + blaus. Per fitxa: els marcs en base 3 (2 verd, 1 blau, 0 vermell).
   */
  fb(a: number, b: number): number;
  /** Les pistes de l'encert. */
  win: number;
}

function makeConfig(name: string, tiles: number, pistes: Pistes): Config {
  const codes = allCodes(tiles, CODE_LENGTH);
  const n = codes.length;
  // Una taula de posició de cada fitxa per combinació: el recompte és O(4).
  const pos = new Int8Array(n * tiles).fill(-1);
  codes.forEach((c, i) => c.forEach((t, p) => (pos[i * tiles + t] = p)));
  const raw = (a: number, b: number) => {
    let f = 0, green = 0, blue = 0;
    const cb = codes[b];
    for (let p = 0; p < CODE_LENGTH; p++) {
      const at = pos[a * tiles + cb[p]];
      f = f * 3 + (at < 0 ? 0 : at === p ? 2 : 1);
      if (at === p) green++;
      else if (at >= 0) blue++;
    }
    return pistes === 'agrupades' ? green * (CODE_LENGTH + 1) + blue : f;
  };
  const win = pistes === 'agrupades' ? CODE_LENGTH * (CODE_LENGTH + 1) : 3 ** CODE_LENGTH - 1;
  if (n <= 2000) {
    const table = new Uint8Array(n * n);
    for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) table[a * n + b] = raw(a, b);
    return { name, tiles, pistes, codes, fb: (a, b) => table[a * n + b], win };
  }
  return { name, tiles, pistes, codes, fb: raw, win };
}

type Strategy = (cfg: Config, secret: number, rng: Rng) => number;

/** Principiant: només encaixa amb els marcs dels dos darrers intents. */
const MEMORY = 2;
const beginner: Strategy = (cfg, secret, rng) => {
  const n = cfg.codes.length;
  const tried = new Set<number>();
  let recent: [number, number][] = [];
  // `g` hi encaixa si, amb `g` com a secret, els intents recordats haurien rebut els mateixos marcs.
  const fits = (g: number) => recent.every(([c, f]) => cfg.fb(g, c) === f);
  for (let turn = 1; turn <= LIMIT; turn++) {
    let guess = -1;
    for (let k = 0; k < 20000 && guess < 0; k++) {
      const g = Math.floor(rng() * n);
      if (tried.has(g)) continue;
      if (fits(g)) guess = g;
    }
    if (guess < 0) {
      const options = cfg.codes.map((_, i) => i).filter((g) => !tried.has(g) && fits(g));
      guess = options.length ? options[Math.floor(rng() * options.length)] : cfg.codes.findIndex((_, i) => !tried.has(i));
    }
    tried.add(guess);
    const f = cfg.fb(secret, guess);
    if (f === cfg.win) return turn;
    recent = [...recent, [guess, f] as [number, number]].slice(-MEMORY);
  }
  return LIMIT + 1;
};

/** Intermedi: una combinació a l'atzar entre les compatibles amb totes les pistes. */
const intermediate: Strategy = (cfg, secret, rng) => {
  let candidates = cfg.codes.map((_, i) => i);
  for (let turn = 1; turn <= LIMIT; turn++) {
    const guess = candidates[Math.floor(rng() * candidates.length)];
    const f = cfg.fb(secret, guess);
    if (f === cfg.win) return turn;
    candidates = candidates.filter((c) => c !== guess && cfg.fb(c, guess) === f);
  }
  return LIMIT + 1;
};

/** Avançat: l'intent amb més entropia. Determinista: les decisions es memoritzen per historial. */
function advancedFor(cfg: Config): Strategy {
  const memo = new Map<string, number>();
  const all = cfg.codes.map((_, i) => i);
  const pick = (key: string, candidates: number[]): number => {
    const known = memo.get(key);
    if (known !== undefined) return known;
    let guess: number;
    if (candidates.length <= 2) guess = candidates[0];
    else {
      let pool: number[];
      if (cfg.codes.length <= 2000) pool = all;
      else {
        const rng = createRng(candidates.length * 7919 + candidates[0]);
        const sample = (list: number[], k: number) => {
          if (list.length <= k) return list;
          const out = new Set<number>();
          while (out.size < k) out.add(list[Math.floor(rng() * list.length)]);
          return [...out];
        };
        pool = [...sample(candidates, 400), ...sample(all, 300)];
      }
      const inSet = new Set(candidates);
      let best = -1, bestScore = -Infinity;
      const counts = new Map<number, number>();
      for (const g of pool) {
        counts.clear();
        for (const c of candidates) {
          const f = cfg.fb(c, g);
          counts.set(f, (counts.get(f) ?? 0) + 1);
        }
        let h = 0;
        for (const k of counts.values()) h -= (k / candidates.length) * Math.log2(k / candidates.length);
        // Empat: millor una combinació que pot ser la bona.
        const score = h + (inSet.has(g) ? 1e-6 : 0);
        if (score > bestScore) {
          bestScore = score;
          best = g;
        }
      }
      guess = best;
    }
    memo.set(key, guess);
    return guess;
  };
  return (c, secret) => {
    let candidates = all;
    let key = '';
    for (let turn = 1; turn <= LIMIT; turn++) {
      // El primer intent: totes les combinacions són equivalents per simetria.
      const guess = turn === 1 ? 0 : pick(key, candidates);
      const f = c.fb(secret, guess);
      if (f === cfg.win) return turn;
      candidates = candidates.filter((x) => x !== guess && c.fb(x, guess) === f);
      key += `${guess}:${f};`;
    }
    return LIMIT + 1;
  };
}

interface Summary {
  strategy: string;
  games: number;
  mean: number;
  dist: number[];
  within: (n: number) => number;
}

function run(cfg: Config, name: string, strategy: Strategy, repeats: number): Summary {
  const dist = new Array(LIMIT + 2).fill(0);
  const rng = createRng(0x2c0d1 + cfg.tiles + (cfg.pistes === 'agrupades' ? 100 : 0));
  let total = 0, games = 0;
  for (let r = 0; r < repeats; r++) {
    for (let s = 0; s < cfg.codes.length; s++) {
      const t = strategy(cfg, s, rng);
      dist[Math.min(t, LIMIT + 1)]++;
      total += t;
      games++;
    }
  }
  const within = (n: number) => (100 * dist.slice(1, n + 1).reduce((a, b) => a + b, 0)) / games;
  return { strategy: name, games, mean: total / games, dist, within };
}

const pct = (x: number) => `${x.toFixed(1).replace('.', ',')} %`;
const num = (x: number) => x.toFixed(2).replace('.', ',');

function report(cfg: Config, rows: Summary[]): string {
  const lines = [
    `### ${cfg.name}, ${codeCount(cfg.tiles, CODE_LENGTH).toLocaleString('ca')} combinacions, pistes ${cfg.pistes}`,
    '',
    '| Jugador | Partides | Mitjana d’intents | Victòries amb 8 | En ≤ 4 | En ≤ 5 | En ≤ 6 | En ≤ 7 | En ≤ 10 |',
    '| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |',
    ...rows.map((r) => `| ${r.strategy} | ${r.games.toLocaleString('ca')} | ${num(r.mean)} | ${pct(r.within(MAX_TRIES))} | ${pct(r.within(4))} | ${pct(r.within(5))} | ${pct(r.within(6))} | ${pct(r.within(7))} | ${pct(r.within(10))} |`),
    '',
    'Distribució (percentatge de partides resoltes en cada intent; «>8» no es resol amb 8 intents):',
    '',
    `| Jugador | ${Array.from({ length: 8 }, (_, i) => i + 1).join(' | ')} | >8 |`,
    `| --- |${' ---: |'.repeat(9)}`,
    ...rows.map((r) => {
      const cells = Array.from({ length: 8 }, (_, i) => pct((100 * r.dist[i + 1]) / r.games));
      const rest = r.dist.slice(9).reduce((a, b) => a + b, 0);
      return `| ${r.strategy} | ${cells.join(' | ')} | ${pct((100 * rest) / r.games)} |`;
    }),
    '',
  ];
  return lines.join('\n');
}

const started = Date.now();
const out: string[] = [];
const results: Record<string, Summary[]> = {};
const CONFIGS = [
  ['joc', '10 fitxes amb el lila i un marc per fitxa (el joc)', 10, 'per fitxa', 1],
  ['agrupades', '10 fitxes amb pistes agrupades (descartades)', 10, 'agrupades', 1],
  ['abans8', '8 fitxes amb pistes agrupades (la primera versió)', 8, 'agrupades', 3],
] as const;
for (const [key, name, tiles, pistes, repeats] of CONFIGS) {
  const cfg = makeConfig(name, tiles, pistes);
  const rows = [
    run(cfg, 'Principiant', beginner, repeats),
    run(cfg, 'Intermedi', intermediate, repeats),
    run(cfg, 'Avançat', advancedFor(cfg), 1),
  ];
  results[key] = rows;
  out.push(report(cfg, rows));
  console.error(`${name} fet en ${((Date.now() - started) / 1000).toFixed(1)} s`);
}

const [b, i, a] = results.joc;
const [b8, i8, a8] = results.abans8;
const [bg, ig, ag] = results.agrupades;
const doc = `# RemiCodi · Calibratge

Fitxer generat per \`tools/remicodi-calibratge.ts\` (no l’editis a mà). Llavors fixes: el mateix codi dona el mateix resultat. El joc fa servir 10 fitxes (vermell, blau, groc, negre i lila, amb l’1 i el 2), 4 fitxes amagades, ${MAX_TRIES} intents i un marc per fitxa: verd si és al seu lloc, blau si és en un altre lloc i vermell si no hi és.

${out.join('\n')}
## Lectura

- Amb la configuració del joc, el jugador intermedi resol de mitjana en ${num(i.mean)} intents i guanya el ${pct(i.within(MAX_TRIES))} de les partides amb ${MAX_TRIES} intents; l’avançat, en ${num(a.mean)} (${pct(a.within(MAX_TRIES))}); el principiant, en ${num(b.mean)} (${pct(b.within(MAX_TRIES))}).
- Diferència entre estratègies: principiant − intermedi = ${num(b.mean - i.mean)} intents; intermedi − avançat = ${num(i.mean - a.mean)} intents.
- Amb 10 fitxes i pistes agrupades (descartades): principiant ${num(bg.mean)} (${pct(bg.within(MAX_TRIES))}), intermedi ${num(ig.mean)} (${pct(ig.within(MAX_TRIES))}) i avançat ${num(ag.mean)} (${pct(ag.within(MAX_TRIES))}).
- Amb 8 fitxes i pistes agrupades (la primera versió): principiant ${num(b8.mean)} (${pct(b8.within(MAX_TRIES))}), intermedi ${num(i8.mean)} (${pct(i8.within(MAX_TRIES))}) i avançat ${num(a8.mean)} (${pct(a8.within(MAX_TRIES))}).
`;

if (process.argv.includes('--sense-escriure')) console.log(doc);
else {
  writeFileSync(new URL('../docs/REMICODI-CALIBRATGE.md', import.meta.url), doc);
  console.log(doc);
}
