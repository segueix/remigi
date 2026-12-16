/**
 * El calibratge del RemiCodi de 15 fitxes: jugadors automàtics que juguen els
 * 32.760 faristols possibles amb la regla de deducció (regles de la versió 3).
 *
 *     npx tsx tools/remicodi-calibratge.ts            (escriu docs/REMICODI-CALIBRATGE.md)
 *     npx tsx tools/remicodi-calibratge.ts --sense-escriure
 *
 * No va al paquet del jugador: només importa el motor pur
 * (`apps/web/src/remicodi/codi.ts` i `regles.ts`), igual que les proves. Cada
 * intent de cada jugador es comprova amb el validador real del joc
 * (`isLegalRow` amb les pistes visibles): si algun no fos legal, l'script
 * s'aturaria.
 *
 * Jugadors (sense límit d'intents, fins a 30: així es veu què passaria amb 7,
 * 8 o 10):
 *
 * - Referència (la de l'especificació): els codis en ordre lexicogràfic
 *   (fitxes 0–14), comença amb 0, 1, 2, 3 i després conserva els secrets
 *   candidats (els que donarien exactament totes les pistes vistes).
 *   · Amb un o dos candidats, prova el primer.
 *   · Amb exactament tres descobertes i almenys dues fitxes noves, mira les
 *     files legals amb dues descobertes i dues de noves, amb cada descoberta
 *     només a caselles que encara ocupa en algun candidat. Si no n'hi ha cap,
 *     els candidats.
 *   · Si no, els mateixos candidats.
 *   · Tria l'intent que minimitza la suma dels quadrats de les mides dels
 *     grups de candidats per patró de quatre marcs; empat, el primer en ordre
 *     lexicogràfic. Les partides amb el mateix historial comparteixen el
 *     càlcul (es construeix un sol arbre de decisions).
 * - Referència sense l'excepció: la mateixa, però sempre entre candidats (per
 *   veure què aporta deixar una descoberta fora).
 * - Intermedi: comença igual i després tria a l'atzar un dels candidats (que
 *   sempre és una fila legal).
 * - Principiant: només recorda les pistes dels dos darrers intents i tria a
 *   l'atzar una fila que hi encaixi, que no hagi provat i que el joc accepti
 *   (el joc no el deixa fer una fila il·legal).
 *
 * Per comparar, el principiant també juga les 15 fitxes sense la regla, i
 * l'intermedi i el principiant, el joc d'abans (10 fitxes, sense regla).
 */
import { writeFileSync } from 'node:fs';
import { createRng, type Rng } from '../packages/core/src/core/random';
import { allCodes, CODE_LENGTH, codeIndex, MAX_TRIES, RULES, type Hint, type Rules } from '../apps/web/src/remicodi/codi';
import { isLegalRow, knowledgeOf, minDiscovered, placementIssue, type Clue, type Knowledge } from '../apps/web/src/remicodi/regles';

const LIMIT = 30;
const HINTS: Hint[] = ['red', 'blue', 'green'];

interface Config {
  rules: Rules;
  codes: number[][];
  /** Les pistes de l'intent `b` contra el secret `a`, en base 3 (2 verd, 1 blau, 0 vermell; la casella 1 és la xifra més alta). */
  fb(a: number, b: number): number;
  index(code: readonly number[]): number;
  /** Les fitxes de cada codi, en bits (per descartar candidats de pressa). */
  mask: Uint32Array;
}

const WIN = 3 ** CODE_LENGTH - 1;

function makeConfig(rules: Rules): Config {
  const tiles = rules.tiles;
  const codes = allCodes(tiles, CODE_LENGTH);
  const pos = new Int8Array(codes.length * tiles).fill(-1);
  codes.forEach((c, i) => c.forEach((t, p) => (pos[i * tiles + t] = p)));
  const flat = new Int8Array(codes.length * CODE_LENGTH);
  codes.forEach((c, i) => c.forEach((t, p) => (flat[i * CODE_LENGTH + p] = t)));
  const fb = (a: number, b: number) => {
    let f = 0;
    const base = a * tiles;
    const g = b * CODE_LENGTH;
    for (let p = 0; p < CODE_LENGTH; p++) {
      const at = pos[base + flat[g + p]];
      f = f * 3 + (at < 0 ? 0 : at === p ? 2 : 1);
    }
    return f;
  };
  const mask = new Uint32Array(codes.length);
  codes.forEach((c, i) => c.forEach((t) => (mask[i] |= 1 << t)));
  return { rules, codes, fb, index: (code) => codeIndex(code, tiles), mask };
}

const hintsOf = (pattern: number): Hint[] => {
  const out: Hint[] = [];
  for (let p = CODE_LENGTH - 1; p >= 0; p--) {
    out[p] = HINTS[pattern % 3];
    pattern = Math.floor(pattern / 3);
  }
  return out;
};

/** Comprova un intent amb el validador del joc (les pistes visibles i prou). */
function assertLegal(cfg: Config, clues: readonly Clue[], guess: number, who: string) {
  const k = knowledgeOf(clues, cfg.rules);
  if (!isLegalRow(k, cfg.codes[guess])) {
    throw new Error(`${who}: l’intent ${cfg.codes[guess].join(',')} no és legal després de ${clues.map((c) => c.guess.join(',')).join(' | ')}`);
  }
}

/* ---------- Referència: un sol arbre de decisions ---------- */

function sumSquares(cfg: Config, candidates: readonly number[], guess: number, counts: Int32Array): number {
  counts.fill(0);
  for (const c of candidates) counts[cfg.fb(c, guess)]++;
  let s = 0;
  for (let i = 0; i < counts.length; i++) s += counts[i] * counts[i];
  return s;
}

/** Les files d'exploració: dues descobertes (a caselles que encara ocupen en algun candidat) i dues fitxes noves. */
function explorationRows(cfg: Config, k: Knowledge, candidates: readonly number[]): number[] {
  const where = new Map<number, Set<number>>();
  for (const id of k.discovered) where.set(id, new Set());
  for (const c of candidates) cfg.codes[c].forEach((id, p) => where.get(id)?.add(p));
  const out: number[] = [];
  const d = k.discovered;
  for (let i = 0; i < d.length; i++) {
    for (let j = i + 1; j < d.length; j++) {
      for (const pa of where.get(d[i])!) {
        for (const pb of where.get(d[j])!) {
          if (pa === pb) continue;
          const rest = [0, 1, 2, 3].filter((p) => p !== pa && p !== pb);
          for (const x of k.fresh) {
            for (const y of k.fresh) {
              if (x === y) continue;
              const row = new Array<number>(CODE_LENGTH);
              row[pa] = d[i];
              row[pb] = d[j];
              row[rest[0]] = x;
              row[rest[1]] = y;
              if (isLegalRow(k, row)) out.push(cfg.index(row));
            }
          }
        }
      }
    }
  }
  return [...new Set(out)].sort((a, b) => a - b);
}

interface TreeStats {
  /** Intents de cada secret. */
  tries: Int32Array;
  nodes: number;
  explorations: number;
}

function referenceTree(cfg: Config, explore: boolean): TreeStats {
  const tries = new Int32Array(cfg.codes.length);
  const counts = new Int32Array(3 ** CODE_LENGTH);
  const stats: TreeStats = { tries, nodes: 0, explorations: 0 };
  const first = cfg.index([0, 1, 2, 3]);
  const visit = (candidates: number[], clues: Clue[], depth: number) => {
    if (depth > LIMIT) throw new Error('Massa intents');
    stats.nodes++;
    let guess: number;
    if (depth === 1) guess = first;
    else if (candidates.length <= 2) guess = candidates[0];
    else {
      const k = knowledgeOf(clues, cfg.rules);
      let pool = candidates;
      if (explore && k.discovered.length === 3 && k.fresh.length >= 2) {
        const rows = explorationRows(cfg, k, candidates);
        if (rows.length) pool = rows;
      }
      guess = pool[0];
      let best = Infinity;
      for (const g of pool) {
        const s = sumSquares(cfg, candidates, g, counts);
        if (s < best || (s === best && g < guess)) {
          best = s;
          guess = g;
        }
      }
      if (pool !== candidates) stats.explorations++;
    }
    assertLegal(cfg, clues, guess, 'Referència');
    const groups = new Map<number, number[]>();
    for (const c of candidates) {
      const f = cfg.fb(c, guess);
      const list = groups.get(f);
      if (list) list.push(c);
      else groups.set(f, [c]);
    }
    for (const [f, group] of groups) {
      if (f === WIN) {
        for (const c of group) tries[c] = depth;
        continue;
      }
      visit(group, [...clues, { guess: cfg.codes[guess], hints: hintsOf(f) }], depth + 1);
    }
  };
  visit(cfg.codes.map((_, i) => i), [], 1);
  return stats;
}

/* ---------- Intermedi i principiant ---------- */

type Strategy = (cfg: Config, secret: number, rng: Rng) => number;

/** Intermedi: el primer intent com la referència i després un candidat a l'atzar. */
function intermediateFor(cfg: Config): Strategy {
  const first = cfg.index([0, 1, 2, 3]);
  const groups = new Map<number, number[]>();
  cfg.codes.forEach((_, c) => {
    const f = cfg.fb(c, first);
    const list = groups.get(f);
    if (list) list.push(c);
    else groups.set(f, [c]);
  });
  return (_, secret, rng) => {
    let f = cfg.fb(secret, first);
    if (f === WIN) return 1;
    const clues: Clue[] = [{ guess: cfg.codes[first], hints: hintsOf(f) }];
    let candidates = groups.get(f)!;
    for (let turn = 2; turn <= LIMIT; turn++) {
      const guess = candidates[Math.floor(rng() * candidates.length)];
      assertLegal(cfg, clues, guess, 'Intermedi');
      f = cfg.fb(secret, guess);
      if (f === WIN) return turn;
      clues.push({ guess: cfg.codes[guess], hints: hintsOf(f) });
      candidates = candidates.filter((c) => c !== guess && cfg.fb(c, guess) === f);
    }
    return LIMIT + 1;
  };
}

/**
 * Principiant: només recorda els dos darrers intents. Tria a l'atzar una fila
 * que encaixi amb aquells dos intents, que no hagi provat i que el joc accepti
 * (el joc no el deixa validar una fila il·legal).
 */
const MEMORY = 2;
/**
 * La legalitat d'una fila amb aquestes pistes, precalculada per torn (les
 * caselles permeses de cada fitxa i el mínim de descobertes): el mateix que
 * `isLegalRow`, però prou ràpid per recórrer els 32.760 codis a cada torn.
 * L'intent triat es torna a comprovar amb el validador del joc (`assertLegal`).
 */
function legalFilter(cfg: Config, k: Knowledge): (g: number) => boolean {
  if (!k.active) return () => true;
  const tiles = cfg.rules.tiles;
  const allowed = new Uint8Array(CODE_LENGTH * tiles);
  for (let s = 0; s < CODE_LENGTH; s++) for (let t = 0; t < tiles; t++) allowed[s * tiles + t] = placementIssue(k, t, s) ? 0 : 1;
  const disc = new Uint8Array(tiles);
  for (const t of k.discovered) disc[t] = 1;
  const min = minDiscovered(k);
  return (g) => {
    const code = cfg.codes[g];
    let n = 0;
    for (let s = 0; s < CODE_LENGTH; s++) {
      const t = code[s];
      if (!allowed[s * tiles + t]) return false;
      n += disc[t];
    }
    return n >= min;
  };
}

const beginner: Strategy = (cfg, secret, rng) => {
  const clues: Clue[] = [];
  const tried = new Uint8Array(cfg.codes.length);
  let recent: [number, number][] = [];
  const n = cfg.codes.length;
  for (let turn = 1; turn <= LIMIT; turn++) {
    const k = knowledgeOf(clues, cfg.rules);
    let guess: number;
    if (!recent.length) guess = Math.floor(rng() * n);
    else {
      // Les que encaixen amb els intents recordats (un recorregut ràpid) i, d'aquestes, les legals.
      const options: number[] = [];
      const legal = legalFilter(cfg, k);
      const [c1, f1] = recent[recent.length - 1];
      const [c0, f0] = recent[0];
      // Filtre previ amb bits: les fitxes vermelles dels intents recordats no hi poden ser i les altres hi han de ser.
      let need = 0, ban = 0;
      for (const [c, f] of recent) {
        const code = cfg.codes[c];
        for (let p = 0; p < CODE_LENGTH; p++) {
          const hit = Math.floor(f / 3 ** (CODE_LENGTH - 1 - p)) % 3;
          if (hit === 0) ban |= 1 << code[p];
          else need |= 1 << code[p];
        }
      }
      const mask = cfg.mask;
      for (let g = 0; g < n; g++) {
        const m = mask[g];
        if ((m & ban) !== 0 || (m & need) !== need || tried[g] || cfg.fb(g, c1) !== f1 || cfg.fb(g, c0) !== f0) continue;
        if (legal(g)) options.push(g);
      }
      guess = options[Math.floor(rng() * options.length)];
    }
    assertLegal(cfg, clues, guess, 'Principiant');
    tried[guess] = 1;
    const f = cfg.fb(secret, guess);
    if (f === WIN) return turn;
    clues.push({ guess: cfg.codes[guess], hints: hintsOf(f) });
    recent = [...recent, [guess, f] as [number, number]].slice(-MEMORY);
  }
  return LIMIT + 1;
};

/* ---------- Resultats ---------- */

interface Summary {
  strategy: string;
  games: number;
  mean: number;
  max: number;
  /** Partides resoltes en cada intent (la posició 0 no es fa servir; LIMIT + 1, no resoltes). */
  dist: number[];
  within(n: number): number;
}

function summarize(strategy: string, tries: ArrayLike<number>): Summary {
  const dist = new Array(LIMIT + 2).fill(0);
  let total = 0, max = 0;
  for (let i = 0; i < tries.length; i++) {
    const t = Math.min(tries[i], LIMIT + 1);
    dist[t]++;
    total += t;
    max = Math.max(max, t);
  }
  const games = tries.length;
  return { strategy, games, mean: total / games, max, dist, within: (n) => (100 * dist.slice(1, n + 1).reduce((a, b) => a + b, 0)) / games };
}

function runStrategy(cfg: Config, name: string, strategy: Strategy, seed: number): Summary {
  const rng = createRng(seed);
  const tries = new Int32Array(cfg.codes.length);
  for (let s = 0; s < cfg.codes.length; s++) tries[s] = strategy(cfg, s, rng);
  return summarize(name, tries);
}

const pct = (x: number) => `${x.toFixed(1).replace('.', ',')} %`;
const num = (x: number, d = 2) => x.toFixed(d).replace('.', ',');
const int = (x: number) => x.toLocaleString('ca');

function table(title: string, rows: Summary[]): string {
  return [
    `### ${title}`,
    '',
    '| Jugador | Partides | Mitjana d’intents | Màxim | Victòries amb 8 | En ≤ 5 | En ≤ 6 | En ≤ 7 | En ≤ 10 |',
    '| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |',
    ...rows.map((r) => `| ${r.strategy} | ${int(r.games)} | ${num(r.mean, 5)} | ${r.max > LIMIT ? `> ${LIMIT}` : r.max} | ${pct(r.within(MAX_TRIES))} | ${pct(r.within(5))} | ${pct(r.within(6))} | ${pct(r.within(7))} | ${pct(r.within(10))} |`),
    '',
    'Partides resoltes en cada intent («>8»: no es resol amb 8 intents):',
    '',
    `| Jugador | ${Array.from({ length: 8 }, (_, i) => i + 1).join(' | ')} | >8 |`,
    `| --- |${' ---: |'.repeat(9)}`,
    ...rows.map((r) => `| ${r.strategy} | ${Array.from({ length: 8 }, (_, i) => int(r.dist[i + 1])).join(' | ')} | ${int(r.dist.slice(9).reduce((a, b) => a + b, 0))} |`),
    '',
  ].join('\n');
}

const started = Date.now();
const lap = (what: string) => console.error(`${what} · ${((Date.now() - started) / 1000).toFixed(1)} s`);

const v3 = makeConfig(RULES[3]);
const free15 = makeConfig({ ...RULES[3], deduction: false });
const v2 = makeConfig(RULES[2]);

const ref = referenceTree(v3, true);
lap(`Referència (${int(ref.nodes)} decisions, ${int(ref.explorations)} amb fila d’exploració)`);
const reference = summarize('Referència', ref.tries);
if (process.argv.includes('--nomes-referencia')) {
  console.log(reference.dist.slice(1, 9).join(', '), reference.mean, reference.max);
  process.exit(0);
}
const refNoExplore = referenceTree(v3, false);
lap('Referència sense l’excepció');
const referenceNo = summarize('Referència sense l’excepció', refNoExplore.tries);
const mid = runStrategy(v3, 'Intermedi', intermediateFor(v3), 0x15c0d1);
lap('Intermedi');
const low = runStrategy(v3, 'Principiant', beginner, 0x15c0d2);
lap('Principiant');
const lowFree = runStrategy(free15, 'Principiant sense la regla', beginner, 0x15c0d3);
lap('Principiant sense la regla');
const mid2 = runStrategy(v2, 'Intermedi', intermediateFor(v2), 0x10c0d1);
const low2 = runStrategy(v2, 'Principiant', beginner, 0x10c0d2);
lap('Joc d’abans');

/** La distribució de referència de l'especificació (1 a 8 intents) i la mitjana. */
const EXPECTED = [1, 44, 491, 2571, 8126, 15259, 6268, 0];
const EXPECTED_MEAN = 5.73584;
const got = reference.dist.slice(1, 9);
const matches = got.every((n, i) => n === EXPECTED[i]) && Math.abs(reference.mean - EXPECTED_MEAN) < 5e-6;

const doc = `# RemiCodi · Calibratge

Fitxer generat per \`tools/remicodi-calibratge.ts\` (no l’editis a mà). Llavors fixes: el mateix codi dona el mateix resultat. El joc té 15 fitxes (vermell, blau, groc, negre i lila, de l’1 al 3), 4 fitxes amagades sense repeticions (32.760 faristols), ${MAX_TRIES} intents, un marc per fitxa i la regla de deducció: les fitxes descobertes (verdes o blaves) s’han de tornar a jugar, amb l’excepció de les tres (vegeu [REMICODI.md](REMICODI.md)). Cada intent de cada jugador automàtic es comprova amb el validador del joc.

${table('El joc: 15 fitxes amb la regla de deducció, els 32.760 faristols', [reference, referenceNo, mid, low])}
${table('Per comparar: 15 fitxes sense la regla', [lowFree])}
${table('Per comparar: el joc d’abans (10 fitxes, sense la regla), els 5.040 faristols', [mid2, low2])}
## L’estratègia de referència

- Distribució obtinguda (1 a 8 intents): ${got.map(int).join(', ')}; mitjana ${num(reference.mean, 5)}; màxim ${reference.max}.
- Distribució de referència de l’especificació: ${EXPECTED.map(int).join(', ')}; mitjana ${num(EXPECTED_MEAN, 5)}.
- **${matches ? 'Coincideixen exactament.' : 'No coincideixen: vegeu la lectura.'}**
- L’arbre de decisions té ${int(ref.nodes)} decisions; en ${int(ref.explorations)} es juga una fila d’exploració (dues descobertes i dues fitxes noves).

## Lectura

- La referència resol tots els faristols en ${reference.max} intents com a molt (${pct(reference.within(MAX_TRIES))} amb ${MAX_TRIES}). És una estratègia de referència, no una garantia per a qualsevol jugador.
- L’excepció de les tres val ${num(referenceNo.mean - reference.mean, 3)} intents de mitjana a la referència (sense, ${num(referenceNo.mean, 3)} i un màxim de ${referenceNo.max}).
- L’intermedi (un candidat a l’atzar a cada torn) fa ${num(mid.mean)} intents de mitjana i guanya el ${pct(mid.within(MAX_TRIES))} amb ${MAX_TRIES} intents. Com que un candidat sempre compleix la regla, la regla no el canvia.
- El principiant, que només recorda els dos últims intents, fa ${num(low.mean)} intents i guanya el ${pct(low.within(MAX_TRIES))}. Sense la regla, amb les mateixes 15 fitxes, faria ${num(lowFree.mean)} intents i guanyaria el ${pct(lowFree.within(MAX_TRIES))}: la regla l’obliga a aprofitar els encerts.
- Amb el joc d’abans (10 fitxes): intermedi ${num(mid2.mean)} (${pct(mid2.within(MAX_TRIES))}) i principiant ${num(low2.mean)} (${pct(low2.within(MAX_TRIES))}).
- Es pot perdre: amb males decisions es poden gastar els ${MAX_TRIES} intents (el principiant no resol el ${pct(100 - low.within(MAX_TRIES))} dels faristols).
`;

if (process.argv.includes('--sense-escriure')) console.log(doc);
else {
  writeFileSync(new URL('../docs/REMICODI-CALIBRATGE.md', import.meta.url), doc);
  console.log(doc);
}
if (!matches) console.error('Atenció: la distribució de la referència no coincideix amb la de l’especificació.');
